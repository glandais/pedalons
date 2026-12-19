package fr.pedalons.service.beta;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.beta.AndroidBetaSignup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.infrastructure.email.EmailService;
import fr.pedalons.repository.beta.AndroidBetaSignupRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Map;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The two mails of the Android beta (docs/LEDGER_*.md API-299): the team's notice of a sign-up, and
 * the member's link, an hour after an admin ticked them as added to the Google group.
 *
 * <p>Each row is claimed in a short transaction — its due date cleared under a row lock — before
 * its mail leaves outside any transaction, so two backends of a rolling deploy never both send it.
 * A failed send is owed again {@link #RETRY} later.
 */
@ApplicationScoped
public class AndroidBetaMailer {

  private static final Logger LOG = Logger.getLogger(AndroidBetaMailer.class);

  static final Duration RETRY = Duration.ofHours(1);

  /** Where a member of the group accepts to test: until they do, the store page is « not found ». */
  static final String OPT_IN_URL = "https://play.google.com/apps/testing/fr.pedalons.mobile";

  static final String STORE_URL =
      "https://play.google.com/store/apps/details?id=fr.pedalons.mobile";
  static final String GROUP_URL = "https://groups.google.com/g/pedalons-testeurs";

  @Inject AndroidBetaSignupRepository repository;
  @Inject EmailService emailService;

  @ConfigProperty(name = "pedalons.android-beta.team-email")
  String teamEmail;

  @ConfigProperty(name = "pedalons.android-beta.contact-email")
  String contactEmail;

  private record Recipient(
      String email,
      String displayName,
      String language,
      String appName,
      String baseUrl,
      @Nullable Instant previouslySentAt) {

    static Recipient of(AndroidBetaSignup signup) {
      User user = signup.getUser();
      return new Recipient(
          user.getEmail(),
          user.getDisplayName(),
          user.getLanguage() != null ? user.getLanguage() : signup.getLanguage(),
          user.getDomain().getName(),
          user.getDomain().getBaseUrl(),
          signup.getLinkSentAt());
    }
  }

  @Scheduled(
      every = "${pedalons.android-beta.every:1m}",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    try {
      sendDue(Instant.now());
    } catch (Exception e) {
      LOG.error("Android beta mails failed", e);
    }
  }

  /** One pass. The tests call it with the instant of their choice: the scheduler is off there. */
  void sendDue(Instant at) {
    Instant now = at.truncatedTo(ChronoUnit.MILLIS);
    for (Long id : QuarkusTransaction.requiringNew().call(() -> repository.findNoticeDueIds(now))) {
      try {
        sendNotice(id, now);
      } catch (RuntimeException e) {
        LOG.warnf("Android beta notice %d not sent: %s", id, e.getMessage());
      }
    }
    for (Long id : QuarkusTransaction.requiringNew().call(() -> repository.findLinkDueIds(now))) {
      try {
        sendDueLink(id, now);
      } catch (RuntimeException e) {
        LOG.warnf("Android beta link %d not sent: %s", id, e.getMessage());
      }
    }
  }

  private void sendNotice(Long id, Instant now) {
    Optional<Recipient> claimed =
        QuarkusTransaction.requiringNew()
            .call(() ->
                repository
                    .lock(id)
                    .filter(s -> isDue(s.getNoticeDueAt(), now))
                    .map(s -> {
                      s.setNoticeDueAt(null);
                      return Recipient.of(s);
                    }));
    if (claimed.isEmpty()) {
      return;
    }
    Recipient member = claimed.get();
    try {
      emailService.sendEmail(
          teamEmail,
          EmailService.ANDROID_BETA_SIGNUP,
          "fr",
          Map.of(
              "appName", member.appName(),
              "displayName", member.displayName(),
              "email", member.email(),
              "groupUrl", GROUP_URL,
              "adminUrl", member.baseUrl() + "/plateforme/beta-android"),
          null,
          contactEmail);
    } catch (RuntimeException e) {
      QuarkusTransaction.requiringNew()
          .run(() -> repository.lock(id).ifPresent(s -> s.setNoticeDueAt(now.plus(RETRY))));
      throw e;
    }
  }

  private void sendDueLink(Long id, Instant now) {
    Optional<Recipient> claimed =
        QuarkusTransaction.requiringNew()
            .call(() ->
                repository
                    .lock(id)
                    .filter(s -> isDue(s.getLinkDueAt(), now))
                    .map(s -> claimLink(s, now)));
    claimed.ifPresent(recipient -> sendLink(id, recipient, now));
  }

  /**
   * Mails the link now, whether or not it already left. Refused while the member is not in the
   * group: the link would lead them nowhere.
   */
  void sendLinkNow(Long id) {
    Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    Recipient recipient =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AndroidBetaSignup signup = repository.lock(id).orElseThrow(NotFoundException::new);
              if (signup.getGroupAddedAt() == null) {
                throw new BusinessException(ErrorCode.STATUS_INVALID);
              }
              return claimLink(signup, now);
            });
    sendLink(id, recipient, now);
  }

  private static Recipient claimLink(AndroidBetaSignup signup, Instant now) {
    Recipient recipient = Recipient.of(signup);
    signup.setLinkDueAt(null);
    signup.setLinkSentAt(now);
    return recipient;
  }

  private void sendLink(Long id, Recipient member, Instant now) {
    try {
      emailService.sendEmail(
          member.email(),
          EmailService.ANDROID_BETA_LINK,
          member.language(),
          Map.of(
              "appName",
              member.appName(),
              "displayName",
              member.displayName(),
              "email",
              member.email(),
              "contactEmail",
              contactEmail,
              "optInUrl",
              OPT_IN_URL,
              "storeUrl",
              STORE_URL),
          contactEmail);
    } catch (RuntimeException e) {
      QuarkusTransaction.requiringNew()
          .run(() ->
              repository
                  .lock(id)
                  .ifPresent(s -> {
                    s.setLinkSentAt(member.previouslySentAt());
                    // A first link is owed still, unless the member left the group meanwhile; a
                    // resend is
                    // the admin's to ask again.
                    if (member.previouslySentAt() == null && s.getGroupAddedAt() != null) {
                      s.setLinkDueAt(now.plus(RETRY));
                    }
                  }));
      throw e;
    }
  }

  private static boolean isDue(@Nullable Instant dueAt, Instant now) {
    return dueAt != null && !dueAt.isAfter(now);
  }
}

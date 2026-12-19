package fr.pedalons.service.beta;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.common.exception.NotFoundException;
import fr.pedalons.domain.beta.AndroidBetaSignup;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.admin.AdminAndroidBetaSignupDto;
import fr.pedalons.dto.beta.AndroidBetaDto;
import fr.pedalons.dto.common.PedalonsPage;
import fr.pedalons.infrastructure.i18n.LanguageResolver;
import fr.pedalons.repository.beta.AndroidBetaSignupRepository;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Admin;
import fr.pedalons.service.security.annotation.Logged;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * Sign-ups to the Android app's closed test, and their follow-up by the platform admin
 * (docs/LEDGER_*.md API-299). Every mail is {@link AndroidBetaMailer}'s.
 */
@ApplicationScoped
public class AndroidBetaService {

  @Inject AndroidBetaSignupRepository repository;
  @Inject AndroidBetaMailer mailer;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject LanguageResolver languageResolver;

  /** Google takes a while to know a new member of the group: an earlier link leads nowhere. */
  @ConfigProperty(name = "pedalons.android-beta.link-delay")
  Duration linkDelay;

  @Logged
  @Transactional
  public AndroidBetaDto mine() {
    return stateOf(pedalonsContext.getUserId());
  }

  @Logged
  @Transactional
  public AndroidBetaDto signUp() {
    User user = pedalonsContext.getUser();
    String language =
        user.getLanguage() != null ? user.getLanguage() : languageResolver.getLanguage();
    repository.insertIfAbsent(user.getId(), language, Instant.now());
    return stateOf(user.getId());
  }

  private AndroidBetaDto stateOf(Long userId) {
    return repository
        .findByUser(userId)
        .map(signup -> new AndroidBetaDto(true, signup.getLinkSentAt() != null))
        .orElseGet(() -> new AndroidBetaDto(false, false));
  }

  @Admin
  @Transactional
  public PedalonsPage<AdminAndroidBetaSignupDto> list(int page, int size) {
    PedalonsPage<AndroidBetaSignup> result = repository.findPage(page, size);
    return new PedalonsPage<>(
        result.items().stream().map(AdminAndroidBetaSignupDto::from).toList(), result.total());
  }

  /** Ticking starts the delay before the link, unless it already left; unticking cancels it. */
  @Admin
  @Transactional
  public AdminAndroidBetaSignupDto setGroup(String signupId, boolean added) {
    AndroidBetaSignup signup = repository.lock(toId(signupId)).orElseThrow(NotFoundException::new);
    if (!added) {
      signup.setGroupAddedAt(null);
      signup.setLinkDueAt(null);
    } else if (signup.getGroupAddedAt() == null) {
      Instant now = Instant.now();
      signup.setGroupAddedAt(now);
      if (signup.getLinkSentAt() == null) {
        signup.setLinkDueAt(now.plus(linkDelay));
      }
    }
    return AdminAndroidBetaSignupDto.from(signup);
  }

  /** No transaction here: the mail leaves between two short ones. */
  @Admin
  public void sendLink(String signupId) {
    mailer.sendLinkNow(toId(signupId));
  }

  private static Long toId(String tsid) {
    try {
      return TsidUtils.toLong(tsid);
    } catch (IllegalArgumentException e) {
      throw new NotFoundException();
    }
  }
}

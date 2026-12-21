package fr.pedalons.service.feedback;

import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.common.exception.ValidationException;
import fr.pedalons.domain.feedback.ErrorOccurrence;
import fr.pedalons.domain.feedback.ErrorSignature;
import fr.pedalons.domain.feedback.FeedbackReport;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.config.VersionDto;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.ClientPlatform;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.infrastructure.hibernate.AdvisoryLock;
import fr.pedalons.repository.feedback.ErrorOccurrenceRepository;
import fr.pedalons.repository.feedback.ErrorSignatureRepository;
import fr.pedalons.repository.feedback.FeedbackReportRepository;
import fr.pedalons.service.config.VersionService;
import fr.pedalons.service.security.ClientAddress;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Public;
import io.quarkus.logging.Log;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Receives what the clients send about bugs: a written report, and the automatic report of an
 * unhandled error. Both are stored, redacted, and left {@code PENDING} for {@link
 * FeedbackGithubWorker} to publish — nothing here talks to GitHub.
 *
 * <p>The site and the app may send both without a session (docs/LEDGER_*.md ISSUE-5, ISSUE-11), so
 * that an error on the login page or screen can be reported. Such a caller is limited by address
 * ({@link VisitorFeedbackGuard}), all the visitors of a domain — site and app together — are
 * limited together, and nothing personal is kept ({@link VisitorRedactor}). A session is recognised by its cookie too ({@link
 * PedalonsQueryContext#getUserNullable}): an error raised before the site got its access token is
 * still the member's.
 */
@ApplicationScoped
public class FeedbackService {

  /** How long an automatic error report is kept. Its signature, and its issue, stay. */
  static final int OCCURRENCE_RETENTION_DAYS = 90;

  /** How long a member's written report is kept once published. */
  static final int REPORT_RETENTION_DAYS = 365;

  /** Longest error message kept for an issue title. */
  private static final int TITLE_LENGTH = 300;

  /** Length of the version columns. */
  private static final int VERSION_LENGTH = 50;

  @ConfigProperty(name = "pedalons.feedback.max-per-window", defaultValue = "5")
  int maxPerWindow;

  @ConfigProperty(name = "pedalons.feedback.rate-limit-window-minutes", defaultValue = "60")
  int windowMinutes;

  @ConfigProperty(name = "pedalons.feedback.errors.max-per-hour", defaultValue = "20")
  int maxErrorsPerHour;

  @ConfigProperty(name = "pedalons.feedback.visitor.max-per-domain-day", defaultValue = "20")
  int maxVisitorReportsPerDay;

  @ConfigProperty(
      name = "pedalons.feedback.visitor.errors.max-per-domain-day",
      defaultValue = "200")
  int maxVisitorErrorsPerDay;

  @Inject AdvisoryLock advisoryLock;
  @Inject VisitorFeedbackGuard visitorGuard;
  @Inject ClientAddress clientAddress;
  @Inject VersionService versionService;
  @Inject PedalonsQueryContext pedalonsContext;
  @Inject ObjectMapper objectMapper;
  @Inject FeedbackReportRepository feedbackReportRepository;
  @Inject ErrorSignatureRepository errorSignatureRepository;
  @Inject ErrorOccurrenceRepository errorOccurrenceRepository;

  /**
   * Files a report.
   *
   * @throws TooManyRequestsException {@code FEEDBACK_RATE_LIMITED} past the per-member quota. A
   *     person does not write five bug reports an hour; a script does, and every one of them is an
   *     issue someone has to read.
   * @throws ValidationException {@code VALIDATION} for a suggestion without a message. A bug may
   *     come without one: the member who hit it may not know what happened. Not a visitor's, unless
   *     an error is attached: hardly any context would speak for them.
   */
  @Public
  @Transactional
  public void submit(FeedbackRequest request) {
    // Blank is absent: ten spaces pass @Size(min = 10), then strip to nothing (docs/LEDGER_*.md
    // ISSUE-5).
    @Nullable String message =
        request.message() == null || request.message().isBlank() ? null : request.message().strip();
    if (request.kind() == FeedbackKind.SUGGESTION && message == null) {
      throw new ValidationException(ErrorCode.VALIDATION, null, null);
    }
    @Nullable User user = pedalonsContext.getUserNullable();
    if (user == null) {
      if (message == null && request.error() == null) {
        throw new ValidationException(ErrorCode.VALIDATION, null, null);
      }
      admitVisitorReport();
    } else {
      admitMemberReport(user);
    }

    ClientContextDto context = redact(request.context());
    @Nullable ClientErrorDto error = request.error() == null ? null : redact(request.error());
    // On the member's form of the error, so that both see the same signature.
    @Nullable String fingerprint = error == null ? null : fingerprint(context, error);
    @Nullable List<ClientLogEntryDto> logs = request.logs();
    if (user == null) {
      context = VisitorRedactor.context(context, visitorVersion(context));
      error = error == null ? null : VisitorRedactor.error(error);
      logs = logs == null ? null : VisitorRedactor.logs(logs);
      message = message == null ? null : VisitorRedactor.text(message);
    }

    FeedbackReport report = new FeedbackReport();
    report.setDomain(pedalonsContext.getDomain());
    report.setUser(user);
    report.setKind(request.kind());
    report.setPlatform(context.platform());
    report.setMessage(message);
    report.setContext(objectMapper.valueToTree(context));
    report.setError(error == null ? null : objectMapper.valueToTree(error));
    report.setLogs(logs == null ? null : logs(logs));
    if (fingerprint != null) {
      // Only an error already reported automatically: a written report never creates a signature,
      // or the daily cap on crash issues could be spent by hand.
      errorSignatureRepository.findByFingerprint(fingerprint).ifPresent(report::setSignature);
    }
    feedbackReportRepository.persist(report);
  }

  /**
   * Records an unhandled error a client caught. Silent past the quota: a client stuck in
   * an error loop must neither be told to retry nor fill the table, and a 429 would only make it
   * log one more error.
   */
  @Public
  @Transactional
  public void reportError(ErrorReportRequest request) {
    @Nullable User user = pedalonsContext.getUserNullable();
    Instant now = Instant.now();
    if (user == null ? !admitVisitorError(now) : !admitMemberError(user, now)) {
      return;
    }

    ClientContextDto context = redact(request.context());
    ClientErrorDto error = redact(request.error());
    String fingerprint = fingerprint(context, error);
    @Nullable List<ClientLogEntryDto> logs = request.logs();
    if (user == null) {
      context = VisitorRedactor.context(context, visitorVersion(context));
      error = VisitorRedactor.error(error);
      logs = logs == null ? null : VisitorRedactor.logs(logs);
    }
    String title = error.type() + ": " + error.message();
    ErrorSignature signature =
        errorSignatureRepository.lockOrCreate(
            fingerprint,
            context.platform(),
            title.length() > TITLE_LENGTH ? title.substring(0, TITLE_LENGTH) : title,
            now);

    signature.setLastSeenAt(now);
    signature.setOccurrenceCount(signature.getOccurrenceCount() + 1);
    String version = context.appVersion();
    boolean trusted = trustedVersion(user, context.platform());
    if (trusted && !signature.getVersions().contains(version)) {
      List<String> versions = new ArrayList<>(signature.getVersions());
      versions.add(version);
      signature.setVersions(versions);
    }
    if (trusted
        && signature.isIssueClosed()
        && signature.getRegressionVersion() == null
        && !signature.getVersionsAtClose().contains(version)) {
      signature.setRegressionVersion(version);
    }

    ErrorOccurrence occurrence = new ErrorOccurrence();
    occurrence.setSignature(signature);
    occurrence.setDomain(pedalonsContext.getDomain());
    occurrence.setUser(user);
    occurrence.setAppVersion(version);
    occurrence.setContext(objectMapper.valueToTree(context));
    occurrence.setError(objectMapper.valueToTree(error));
    occurrence.setLogs(logs == null ? null : logs(logs));
    errorOccurrenceRepository.persist(occurrence);
  }

  /** Enforces the retention windows. Signatures stay: they are the memory of the issues. */
  @Transactional
  public long purgeExpired() {
    Instant now = Instant.now();
    return errorOccurrenceRepository.deleteCreatedBefore(
            now.minus(OCCURRENCE_RETENTION_DAYS, ChronoUnit.DAYS))
        + feedbackReportRepository.deleteCreatedBefore(
            now.minus(REPORT_RETENTION_DAYS, ChronoUnit.DAYS));
  }

  // ------------------------------------------------------------------ quotas
  // Each count below is followed by an insert: the lock of that quota, held until the commit, keeps
  // requests in flight together from all passing it (docs/LEDGER_*.md SEC-55).

  /**
   * Whether the version of an error report may reopen an issue. An unseen version reopens a closed
   * issue, so one anybody can make up would reopen it at will: a member's is believed, the site's
   * is the server's own ({@link #serverVersion}); an app without a session has only its word, so
   * its version is shown and never counted — neither in {@code signature.versions} nor as a
   * regression, nor by {@code ErrorOccurrenceRepository#findVersions} at the closure
   * (docs/LEDGER_*.md ISSUE-11). A regression seen only by people without a session in the app
   * therefore reopens the issue with the first member who meets it.
   */
  static boolean trustedVersion(@Nullable User user, ClientPlatform platform) {
    return user != null || platform == ClientPlatform.WEB;
  }

  /** The site's is the server's; the app's is its own, if it looks like a version. */
  private String visitorVersion(ClientContextDto context) {
    return context.platform() == ClientPlatform.WEB
        ? serverVersion()
        : VisitorRedactor.appVersion(context.appVersion());
  }

  private void admitMemberReport(User user) {
    advisoryLock.lockUntilEndOfTransaction("feedback:report:user:" + user.getId());
    long recent =
        feedbackReportRepository.countByUserSince(
            user.getId(), Instant.now().minus(windowMinutes, ChronoUnit.MINUTES));
    if (recent >= maxPerWindow) {
      Log.warnf(
          "Feedback rate limit exceeded for user=%d (%d in %d min)",
          user.getId(), recent, windowMinutes);
      throw new TooManyRequestsException(
          ErrorCode.FEEDBACK_RATE_LIMITED, Duration.ofMinutes(windowMinutes).toSeconds());
    }
  }

  private boolean admitMemberError(User user, Instant now) {
    advisoryLock.lockUntilEndOfTransaction("feedback:error:user:" + user.getId());
    long recent =
        errorOccurrenceRepository.countByUserSince(user.getId(), now.minus(1, ChronoUnit.HOURS));
    if (recent >= maxErrorsPerHour) {
      Log.debugf(
          "Error report dropped for user=%s: %s in the last hour", user.getId(), (Object) recent);
      return false;
    }
    return true;
  }

  /** By address first, then for the site as a whole: a thousand addresses are not as many issues. */
  private void admitVisitorReport() {
    Long domainId = pedalonsContext.getDomainId();
    visitorGuard.admitReport(domainId, clientAddress.counterKey());
    advisoryLock.lockUntilEndOfTransaction("feedback:report:visitors:" + domainId);
    if (feedbackReportRepository.countVisitorsSince(
            domainId, Instant.now().minus(1, ChronoUnit.DAYS))
        >= maxVisitorReportsPerDay) {
      Log.warnf("Daily cap of visitors' feedback reached on domain=%d", domainId);
      throw new TooManyRequestsException(
          ErrorCode.FEEDBACK_RATE_LIMITED, Duration.ofHours(1).toSeconds());
    }
  }

  private boolean admitVisitorError(Instant now) {
    Long domainId = pedalonsContext.getDomainId();
    if (!visitorGuard.admitError(domainId, clientAddress.counterKey())) {
      return false;
    }
    advisoryLock.lockUntilEndOfTransaction("feedback:error:visitors:" + domainId);
    return errorOccurrenceRepository.countVisitorsSince(domainId, now.minus(1, ChronoUnit.DAYS))
        < maxVisitorErrorsPerDay;
  }

  /** What the site itself sends as its version: it is built and deployed with the API. */
  private String serverVersion() {
    VersionDto version = versionService.getVersion();
    String v = version.commit() == null ? version.apiVersion() : version.commit();
    return v.length() > VERSION_LENGTH ? v.substring(0, VERSION_LENGTH) : v;
  }

  private static String fingerprint(ClientContextDto context, ClientErrorDto error) {
    return ErrorFingerprint.compute(
        context.platform(), error.type(), error.message(), error.stack());
  }

  // ------------------------------------------------------------------ redaction

  private static ClientContextDto redact(ClientContextDto c) {
    return new ClientContextDto(
        c.platform(),
        LogRedactor.redact(c.appVersion()),
        LogRedactor.redactNullable(c.buildNumber()),
        LogRedactor.redactNullable(c.osVersion()),
        LogRedactor.redactNullable(c.device()),
        LogRedactor.redactNullable(c.userAgent()),
        c.route() == null ? null : LogRedactor.redact(stripQuery(c.route())),
        c.locale(),
        c.timezone(),
        c.teamSlug());
  }

  private static ClientErrorDto redact(ClientErrorDto e) {
    return new ClientErrorDto(
        e.type(), LogRedactor.redact(e.message()), LogRedactor.redactNullable(e.stack()));
  }

  private JsonNode logs(List<ClientLogEntryDto> entries) {
    return objectMapper.valueToTree(
        entries.stream()
            .map(e ->
                new ClientLogEntryDto(
                    e.ts(), e.level(), e.source(), LogRedactor.redact(e.message())))
            .toList());
  }

  /** A route is a path: a query string is where the tokens of this API travel. */
  private static String stripQuery(String route) {
    int q = route.indexOf('?');
    int h = route.indexOf('#');
    int cut = q < 0 ? h : h < 0 ? q : Math.min(q, h);
    return cut < 0 ? route : route.substring(0, cut);
  }
}

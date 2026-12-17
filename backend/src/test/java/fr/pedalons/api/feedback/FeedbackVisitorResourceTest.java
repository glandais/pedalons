package fr.pedalons.api.feedback;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.feedback.ErrorOccurrence;
import fr.pedalons.domain.feedback.ErrorSignature;
import fr.pedalons.domain.feedback.FeedbackReport;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.ClientLogLevel;
import fr.pedalons.enums.ClientPlatform;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.infrastructure.github.GitHubIssueClient;
import fr.pedalons.infrastructure.github.GitHubIssueClient.IssueStatus;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.feedback.ErrorOccurrenceRepository;
import fr.pedalons.repository.feedback.ErrorSignatureRepository;
import fr.pedalons.repository.feedback.FeedbackReportRepository;
import fr.pedalons.service.feedback.FeedbackGithubWorker;
import fr.pedalons.service.feedback.VisitorFeedbackGuard;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * Feedback without a session (docs/LEDGER_*.md ISSUE-5, ISSUE-11 for the app): who may send it, how much of it, and what
 * of it reaches GitHub — mocked, as in {@link FeedbackResourceTest}.
 */
@QuarkusTest
class FeedbackVisitorResourceTest extends AbstractResourceTest {

  private static final String OTHER_HOST = "visitors.example.org";

  private static final String STACK =
      """
      TypeError: Boom
          at Xe (https://pedalons.fr/assets/LoginPage-Bx1_aZ9q.js:1:2345)
      """;

  private static final String USER_AGENT =
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)"
          + " Chrome/103.0.5060.114 Safari/537.36";

  @InjectMock GitHubIssueClient github;

  @Inject FeedbackGithubWorker worker;
  @Inject VisitorFeedbackGuard guard;
  @Inject FeedbackReportRepository feedbackReportRepository;
  @Inject ErrorSignatureRepository errorSignatureRepository;
  @Inject ErrorOccurrenceRepository errorOccurrenceRepository;
  @Inject AuthSessionRepository authSessionRepository;

  private int nextIssue;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    guard.clear();
    nextIssue = 100;
    when(github.isConfigured()).thenReturn(true);
    when(github.createIssue(anyString(), anyString(), anyList())).thenAnswer(i -> nextIssue++);
    when(github.status(anyInt())).thenReturn(new IssueStatus(false, null));
  }

  // ------------------------------------------------------------------ fixtures

  private static ClientContextDto context(ClientPlatform platform, String version) {
    return new ClientContextDto(
        platform,
        version,
        null,
        null,
        null,
        USER_AGENT,
        "/equipes/club-secret/sorties/abc",
        "fr",
        "Pacific/Auckland",
        "club-secret");
  }

  private static final String DART_STACK =
      """
      #0      LoginPage._submit (package:pedalons/features/auth/presentation/pages/login_page.dart:120:5)
      #1      _rootRun (dart:async/zone.dart:1525:13)
      """;

  /** What the app sends: model, build, full system, time zone, team — most of it to drop. */
  private static ClientContextDto appContext(ClientPlatform platform, String version) {
    return new ClientContextDto(
        platform,
        version,
        "142",
        platform == ClientPlatform.IOS ? "iOS 18.1.2" : "Android 15 (SDK 35)",
        "Pixel de Léa",
        null,
        "/equipes/club-secret/sorties/abc",
        "fr",
        "Pacific/Auckland",
        "club-secret");
  }

  private static ClientErrorDto dartError(String type) {
    return new ClientErrorDto(type, "Bad state: boom", DART_STACK);
  }

  private static ValidatableResponse sendAppError(
      RequestSpecification caller, String type, String version) {
    return caller
        .body(
            new ErrorReportRequest(
                appContext(ClientPlatform.ANDROID, version), dartError(type), null))
        .when()
        .post("/api/feedback/errors")
        .then();
  }

  private static List<ClientLogEntryDto> logs() {
    return List.of(
        new ClientLogEntryDto(
            Instant.now(), ClientLogLevel.INFO, "navigation", "/equipes/club-secret"),
        new ClientLogEntryDto(
            Instant.now(), ClientLogLevel.WARN, "http", "POST /api/auth/login 500 INTERNAL_ERROR"));
  }

  private static FeedbackRequest feedback(@Nullable String message) {
    return new FeedbackRequest(
        FeedbackKind.BUG, message, context(ClientPlatform.WEB, "abc123"), null, logs());
  }

  private static FeedbackRequest feedback() {
    return feedback("Impossible de me connecter");
  }

  private static ErrorReportRequest error(String type, String version) {
    return new ErrorReportRequest(
        context(ClientPlatform.WEB, version), new ClientErrorDto(type, "Boom", STACK), logs());
  }

  private static RequestSpecification from(String forwardedFor) {
    return given().contentType("application/json").header("X-Forwarded-For", forwardedFor);
  }

  private static ValidatableResponse sendFeedback(RequestSpecification caller) {
    return caller.body(feedback()).when().post("/api/feedback").then();
  }

  private static ValidatableResponse sendError(RequestSpecification caller, String type) {
    return caller.body(error(type, "abc123")).when().post("/api/feedback/errors").then();
  }

  private RequestSpecification member() {
    return given().contentType("application/json").auth().oauth2(getAccessToken(USER1));
  }

  private static String ip(int i) {
    return "203.0.113." + i + ", 10.0.0.2";
  }

  private List<FeedbackReport> reports() {
    return QuarkusTransaction.requiringNew().call(() -> feedbackReportRepository.listAll());
  }

  private List<ErrorSignature> signatures() {
    return QuarkusTransaction.requiringNew().call(() -> errorSignatureRepository.listAll());
  }

  private List<ErrorOccurrence> occurrences() {
    return QuarkusTransaction.requiringNew().call(() -> errorOccurrenceRepository.listAll());
  }

  // ------------------------------------------------------------------ who may send

  @Test
  void aVisitorMaySendBoth_andNoMemberIsRecorded() {
    sendFeedback(from(ip(1))).statusCode(204);
    sendError(from(ip(1)), "TypeError").statusCode(204);

    assertNull(reports().getFirst().getUser());
    assertNull(occurrences().getFirst().getUser());
  }

  /** The app too, since docs/LEDGER_*.md ISSUE-11, under the same rules as the site. */
  @Test
  void theApp_maySendBothWithoutASession() {
    for (ClientPlatform platform : List.of(ClientPlatform.ANDROID, ClientPlatform.IOS)) {
      ClientContextDto app = appContext(platform, "1.4.2");
      from(ip(1))
          .body(new FeedbackRequest(FeedbackKind.BUG, "Un plantage au lancement", app, null, null))
          .when()
          .post("/api/feedback")
          .then()
          .statusCode(204);
      from(ip(1))
          .body(new ErrorReportRequest(app, dartError("StateError"), null))
          .when()
          .post("/api/feedback/errors")
          .then()
          .statusCode(204);
    }
    assertEquals(2, reports().size());
    assertEquals(2, occurrences().size());
    assertTrue(reports().stream().allMatch(r -> r.getUser() == null));
    assertTrue(occurrences().stream().allMatch(o -> o.getUser() == null));
  }

  @Test
  void anInvalidToken_isNotAVisitor() {
    sendFeedback(from(ip(1)).auth().oauth2("not-a-token")).statusCode(401);
  }

  /** An error raised before the site got its access token is still the member's. */
  @Test
  void theSessionCookie_attributesTheReportToItsMember() {
    String refreshToken = "refresh-visitor-test";
    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository.persistAndFlush(
                new AuthSession(
                    authSessionRepository
                        .getEntityManager()
                        .getReference(User.class, user1.getId()),
                    TokenUtils.hashToken(refreshToken),
                    Instant.now().plus(Duration.ofDays(30)))));

    sendFeedback(from(ip(1)).cookie("refresh_token", refreshToken)).statusCode(204);

    assertEquals(user1.getId(), reports().getFirst().getUser().getId());
  }

  @Test
  void withNeitherAMessageNorAnError_itIsRefused() {
    from(ip(1)).body(feedback(null)).when().post("/api/feedback").then().statusCode(400);

    from(ip(1))
        .body(
            new FeedbackRequest(
                FeedbackKind.BUG,
                null,
                context(ClientPlatform.WEB, "abc123"),
                new ClientErrorDto("TypeError", "Boom", STACK),
                null))
        .when()
        .post("/api/feedback")
        .then()
        .statusCode(204);
  }

  // ------------------------------------------------------------------ how much

  @Test
  void theFourthReportOfAnAddress_isRefused() {
    for (int i = 0; i < 3; i++) {
      sendFeedback(from(ip(1))).statusCode(204);
    }
    sendFeedback(from(ip(1)))
        .statusCode(429)
        .header("Retry-After", notNullValue())
        .body("code", equalTo("FEEDBACK_RATE_LIMITED"));
    // A made-up first hop changes nothing; another address, or a member, is not affected.
    sendFeedback(from("198.51.100.99, " + ip(1))).statusCode(429);
    sendFeedback(from(ip(2))).statusCode(204);
    sendFeedback(member().header("X-Forwarded-For", ip(1))).statusCode(204);
    assertEquals(5, reports().size());
  }

  /** The site reads {@code Retry-After} as whole seconds: « Réessayez dans N minutes ». */
  @Test
  void theRefusal_saysInSecondsWhenToRetry() {
    for (int i = 0; i < 3; i++) {
      sendFeedback(from(ip(1))).statusCode(204);
    }
    String retryAfter = sendFeedback(from(ip(1))).statusCode(429).extract().header("Retry-After");

    long seconds = Long.parseLong(retryAfter);
    assertTrue(seconds > 0 && seconds <= 3600, retryAfter);
  }

  /**
   * A team domain is the same site for the counters: the count is keyed by the parent domain, so
   * an alias does not add a quota of its own.
   */
  @Test
  void aTeamDomain_sharesItsSitesCounter() {
    String aliasHost = "club-retours.localhost";
    dataService.createDomainAlias(aliasHost, domain, team1, "Club", "http://" + aliasHost);
    for (int i = 0; i < 3; i++) {
      sendFeedback(from(ip(1))).statusCode(204);
    }
    sendFeedback(from(ip(1)).header("X-Forwarded-Host", aliasHost)).statusCode(429);

    assertEquals(3, reports().size());
    assertTrue(reports().stream().allMatch(r -> r.getDomain().getId().equals(domain.getId())));
  }

  /** A host that names no site is refused before anything is counted or stored. */
  @Test
  void anUnknownHost_isRefused_andCountsNothing() {
    sendFeedback(from(ip(1)).header("X-Forwarded-Host", "inconnu.example.net"))
        .statusCode(404)
        .body("code", equalTo("DOMAIN_NOT_FOUND"));
    assertTrue(reports().isEmpty());

    for (int i = 0; i < 3; i++) {
      sendFeedback(from(ip(1))).statusCode(204);
    }
  }

  @Test
  void theEleventhErrorOfAnAddress_isDroppedSilently() {
    for (int i = 0; i < 11; i++) {
      sendError(from(ip(1)), "TypeError").statusCode(204);
    }
    assertEquals(10, occurrences().size());
    assertEquals(10, signatures().getFirst().getOccurrenceCount());
  }

  @Test
  void aSitesVisitorsAreCappedTogether_andAnotherSiteIsNot() {
    Domain other = dataService.createDomain(OTHER_HOST, "Autre", "https://" + OTHER_HOST);
    for (int i = 0; i < 20; i++) {
      sendFeedback(from(ip(i + 1))).statusCode(204);
    }
    sendFeedback(from(ip(99))).statusCode(429).header("Retry-After", notNullValue());

    sendFeedback(from(ip(99)).header("X-Forwarded-Host", OTHER_HOST)).statusCode(204);
    sendFeedback(member()).statusCode(204);
    assertEquals(
        1, reports().stream().filter(r -> r.getDomain().getId().equals(other.getId())).count());
  }

  @Test
  void aSitesVisitorErrorsAreCappedTogether() {
    for (int i = 0; i < 201; i++) {
      sendError(from(ip(1 + i / 10)), "TypeError").statusCode(204);
    }
    assertEquals(200, occurrences().size());
  }

  @Test
  void anOversizedBody_isRefused() {
    from(ip(1))
        .body("{\"kind\":\"BUG\",\"message\":\"" + "x".repeat(200_000) + "\",\"context\":{}}")
        .when()
        .post("/api/feedback")
        .then()
        .statusCode(413);
  }

  // ------------------------------------------------------------------ what reaches GitHub

  @Test
  void theIssueHoldsNothingPersonal() {
    from(ip(1))
        .body(
            feedback(
                "@octocat voyez https://example.com/x, 192.168.1.12, jane@doe.fr, 06 12 34 56 78"))
        .when()
        .post("/api/feedback")
        .then()
        .statusCode(204);
    // Masked before it is stored: no account can erase it later.
    assertFalse(reports().getFirst().getMessage().contains("jane@doe.fr"));

    worker.publishPending();

    ArgumentCaptor<String> title = ArgumentCaptor.forClass(String.class);
    ArgumentCaptor<String> body = ArgumentCaptor.forClass(String.class);
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<String>> labels = ArgumentCaptor.forClass(List.class);
    verify(github).createIssue(title.capture(), body.capture(), labels.capture());
    String issue = title.getValue() + "\n" + body.getValue();
    for (String personal :
        List.of(
            "203.0.113",
            "192.168.1.12",
            "jane@doe.fr",
            "06 12 34 56 78",
            "example.com",
            "club-secret",
            "Pacific/Auckland",
            "Mozilla",
            "abc123")) {
      assertFalse(issue.contains(personal), personal + " in " + issue);
    }
    assertTrue(issue.contains("Sans session"), issue);
    assertTrue(issue.contains("Chrome 103 · Linux"), issue);
    assertTrue(issue.contains("/equipes/…"), issue);
    assertTrue(issue.contains("POST /api/auth/login 500 INTERNAL_ERROR"), issue);
    // Quoted in a code block, where a mention notifies nobody.
    assertTrue(body.getValue().startsWith("```\n@octocat"), body.getValue());
    assertTrue(labels.getValue().containsAll(List.of("feedback", "visitor")));
  }

  @Test
  void theSameErrorOfAMemberAndAVisitor_isOneIssue() {
    sendError(from(ip(1)), "TypeError").statusCode(204);
    sendError(member(), "TypeError").statusCode(204);

    assertEquals(1, signatures().size());
    assertEquals(2, signatures().getFirst().getOccurrenceCount());
    worker.publishPending();
    worker.publishPending();
    // The member's occurrence is the one shown, though a visitor's could be more recent.
    verify(github, times(1))
        .createIssue(contains("[crash][web]"), contains("Pacific/Auckland"), anyList());

    sendError(from(ip(2)), "TypeError").statusCode(204);
    worker.summarize();
    verify(github).comment(eq(100), contains("1 occurrence sans session"));
  }

  @Test
  void errorsOnlyVisitorsSaw_comeLastAndAreThreeADay() {
    for (String type : List.of("ErrorA", "ErrorB", "ErrorC", "ErrorD")) {
      sendError(from(ip(1)), type).statusCode(204);
    }
    sendError(member(), "MemberError").statusCode(204);

    worker.publishPending();

    ArgumentCaptor<String> titles = ArgumentCaptor.forClass(String.class);
    verify(github, times(4)).createIssue(titles.capture(), anyString(), anyList());
    assertTrue(
        titles.getAllValues().getFirst().contains("MemberError"), titles.getAllValues().toString());

    // Once a member meets it too, the fourth is no longer held back.
    sendError(member(), "ErrorD").statusCode(204);
    worker.publishPending();
    verify(github).createIssue(contains("ErrorD"), anyString(), anyList());
  }

  @Test
  void aMadeUpVersion_doesNotReopenAnIssue() {
    sendError(from(ip(1)), "TypeError").statusCode(204);
    worker.publishPending(); // #100
    sendError(from(ip(1)), "TypeError").statusCode(204);
    when(github.status(100)).thenReturn(new IssueStatus(true, Instant.now()));
    worker.summarize();
    assertTrue(signatures().getFirst().isIssueClosed());

    from(ip(1))
        .body(error("TypeError", "made-up"))
        .when()
        .post("/api/feedback/errors")
        .then()
        .statusCode(204);
    worker.publishPending();

    assertNull(signatures().getFirst().getRegressionVersion());
    verify(github, never()).reopen(anyInt());
  }

  // ------------------------------------------------------------------ the app (ISSUE-11)

  @Test
  void anAppsContext_isReduced() {
    from(ip(1))
        .body(
            new ErrorReportRequest(
                appContext(ClientPlatform.IOS, "1.4.2"),
                dartError("StateError"),
                List.of(
                    new ClientLogEntryDto(
                        Instant.now(), ClientLogLevel.INFO, "navigation", "/equipes/club-secret"),
                    new ClientLogEntryDto(
                        Instant.now(),
                        ClientLogLevel.WARN,
                        "http",
                        "POST /api/auth/login → 401 INVALID_CREDENTIALS"))))
        .when()
        .post("/api/feedback/errors")
        .then()
        .statusCode(204);

    ErrorOccurrence occurrence = occurrences().getFirst();
    assertEquals("1.4.2", occurrence.getAppVersion());
    String context = occurrence.getContext().toString();
    assertTrue(context.contains("\"iOS 18\""), context);
    for (String personal : List.of("142", "Pixel", "Pacific/Auckland", "club-secret", "18.1")) {
      assertFalse(context.contains(personal), personal + " in " + context);
    }
    String logs = occurrence.getLogs().toString();
    assertTrue(logs.contains("POST /api/auth/login 401 INVALID_CREDENTIALS"), logs);
    assertFalse(logs.contains("club-secret"), logs);
    // The stack is where the code failed: kept.
    assertTrue(occurrence.getError().toString().contains("login_page.dart:120:5"));
  }

  @Test
  void anAppsMalformedVersion_becomesUnknown() {
    sendAppError(from(ip(1)), "StateError", "1.4.2+142 jane@doe.fr").statusCode(204);

    assertEquals("unknown", occurrences().getFirst().getAppVersion());
    assertEquals("unknown", occurrences().getFirst().getContext().get("appVersion").asString());
  }

  @Test
  void anAppsMadeUpVersion_isShownButNeverReopensAnIssue() {
    sendAppError(member(), "StateError", "1.0.0").statusCode(204);
    worker.publishPending(); // #100
    // summarize() only reads the status of an issue seen again since it was opened.
    sendAppError(member(), "StateError", "1.0.0").statusCode(204);
    when(github.status(100)).thenReturn(new IssueStatus(true, Instant.now()));
    worker.summarize();
    assertTrue(signatures().getFirst().isIssueClosed());

    sendAppError(from(ip(1)), "StateError", "9.9.9").statusCode(204);
    worker.publishPending();
    worker.summarize();

    ErrorSignature signature = signatures().getFirst();
    assertNull(signature.getRegressionVersion());
    assertFalse(signature.getVersions().contains("9.9.9"), signature.getVersions().toString());
    verify(github, never()).reopen(anyInt());
    // Shown all the same.
    assertTrue(occurrences().stream().anyMatch(o -> o.getAppVersion().equals("9.9.9")));

    // A member's new version still reopens it.
    sendAppError(member(), "StateError", "1.0.1").statusCode(204);
    assertEquals("1.0.1", signatures().getFirst().getRegressionVersion());
  }

  @Test
  void theSameErrorOfAMemberAndAnAppVisitor_isOneIssue() {
    sendAppError(from(ip(1)), "StateError", "1.0.0").statusCode(204);
    sendAppError(member(), "StateError", "1.0.0").statusCode(204);

    assertEquals(1, signatures().size());
    assertEquals(2, signatures().getFirst().getOccurrenceCount());
  }

  @Test
  void anAppsVisitorsShareTheSitesCounters() {
    sendFeedback(from(ip(1))).statusCode(204);
    sendFeedback(from(ip(1))).statusCode(204);
    from(ip(1))
        .body(
            new FeedbackRequest(
                FeedbackKind.BUG,
                "Impossible de me connecter",
                appContext(ClientPlatform.ANDROID, "1.4.2"),
                null,
                null))
        .when()
        .post("/api/feedback")
        .then()
        .statusCode(204);
    from(ip(1))
        .body(
            new FeedbackRequest(
                FeedbackKind.BUG,
                "Toujours impossible",
                appContext(ClientPlatform.IOS, "1.4.2"),
                null,
                null))
        .when()
        .post("/api/feedback")
        .then()
        .statusCode(429);
    assertEquals(3, reports().size());
  }
}

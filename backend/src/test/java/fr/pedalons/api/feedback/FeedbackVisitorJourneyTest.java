package fr.pedalons.api.feedback;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.feedback.FeedbackReport;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ClientLogEntryDto;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.ClientLogLevel;
import fr.pedalons.enums.ClientPlatform;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.enums.GithubSyncStatus;
import fr.pedalons.infrastructure.github.FakeGitHub;
import fr.pedalons.infrastructure.github.FakeGitHub.FakeIssue;
import fr.pedalons.infrastructure.github.FakeGitHub.Request;
import fr.pedalons.infrastructure.github.GitHubIssueClient;
import fr.pedalons.infrastructure.json.ExternalJson;
import fr.pedalons.repository.feedback.FeedbackReportRepository;
import fr.pedalons.service.feedback.FeedbackGithubWorker;
import fr.pedalons.service.feedback.VisitorFeedbackGuard;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.AdditionalAnswers;
import tools.jackson.databind.ObjectMapper;

/**
 * A visitor's feedback, from the HTTP request to the GitHub issue (docs/LEDGER_*.md ISSUE-5): the
 * injected {@link GitHubIssueClient} delegates to a real one, built against {@link FakeGitHub}, so
 * the worker's calls cross HTTP as in production. No call can reach GitHub, no real token exists.
 *
 * <p>Each test sends from its own addresses: the in-memory counter of {@link VisitorFeedbackGuard}
 * is cleared in {@code setUp} anyway.
 */
@QuarkusTest
class FeedbackVisitorJourneyTest extends AbstractResourceTest {

  private static final String DOMAIN = "localhost";

  private static final String STACK =
      """
      TypeError: Boom
          at Xe (https://pedalons.fr/assets/LoginPage-Bx1_aZ9q.js:1:2345)
      """;

  private static final String USER_AGENT =
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko)"
          + " Chrome/103.0.5060.114 Safari/537.36";

  private static final String PERSONAL_MESSAGE =
      "@octocat voyez https://example.com/x, 192.168.1.12, jane@doe.fr, 06 12 34 56 78";

  /** Ten spaces: passes {@code @Size(min = 10)}, says nothing. */
  private static final String BLANK = " ".repeat(10);

  @InjectMock GitHubIssueClient github;

  @Inject @ExternalJson ObjectMapper externalJson;
  @Inject FeedbackGithubWorker worker;
  @Inject VisitorFeedbackGuard guard;
  @Inject FeedbackReportRepository feedbackReportRepository;

  private FakeGitHub fake;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    guard.clear();
    try {
      fake = new FakeGitHub();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    GitHubIssueClient real = fake.client(externalJson);
    when(github.isConfigured()).thenAnswer(AdditionalAnswers.delegatesTo(real));
    when(github.createIssue(anyString(), anyString(), anyList()))
        .thenAnswer(AdditionalAnswers.delegatesTo(real));
    when(github.status(anyInt())).thenAnswer(AdditionalAnswers.delegatesTo(real));
    doAnswer(AdditionalAnswers.delegatesTo(real)).when(github).comment(anyInt(), anyString());
    doAnswer(AdditionalAnswers.delegatesTo(real)).when(github).reopen(anyInt());
  }

  @AfterEach
  void stopFake() {
    fake.close();
  }

  // ------------------------------------------------------------------ fixtures

  private static ClientContextDto context() {
    return new ClientContextDto(
        ClientPlatform.WEB,
        "abc123",
        null,
        null,
        null,
        USER_AGENT,
        "/equipes/club-secret/sorties/abc",
        "fr",
        "Pacific/Auckland",
        "club-secret");
  }

  private static List<ClientLogEntryDto> logs() {
    return List.of(
        new ClientLogEntryDto(
            Instant.now(), ClientLogLevel.INFO, "navigation", "/equipes/club-secret"),
        new ClientLogEntryDto(
            Instant.now(), ClientLogLevel.WARN, "http", "POST /api/auth/login 500 INTERNAL_ERROR"));
  }

  private static ClientErrorDto error(String type) {
    return new ClientErrorDto(type, "Boom", STACK);
  }

  private static RequestSpecification from(int i) {
    return given()
        .contentType("application/json")
        .header("X-Forwarded-For", "203.0.113." + i + ", 10.0.0.2");
  }

  private static ValidatableResponse report(
      RequestSpecification caller,
      FeedbackKind kind,
      @Nullable String message,
      @Nullable ClientErrorDto error) {
    return caller
        .body(new FeedbackRequest(kind, message, context(), error, logs()))
        .when()
        .post("/api/feedback")
        .then();
  }

  private static ValidatableResponse crash(RequestSpecification caller, String type) {
    return caller
        .body(new ErrorReportRequest(context(), error(type), logs()))
        .when()
        .post("/api/feedback/errors")
        .then();
  }

  private RequestSpecification member() {
    return given().contentType("application/json").auth().oauth2(getAccessToken(USER1));
  }

  private List<FeedbackReport> reports() {
    return QuarkusTransaction.requiringNew().call(() -> feedbackReportRepository.listAll());
  }

  private List<FakeIssue> issuesLabelled(String label) {
    return fake.issues().stream().filter(i -> i.labels.contains(label)).toList();
  }

  // ------------------------------------------------------------------ the journeys

  @Test
  void aVisitorsReport_becomesAQuotedIssue_withANeutralTitle() {
    report(from(1), FeedbackKind.BUG, PERSONAL_MESSAGE, null).statusCode(204);

    worker.publishPending();

    assertEquals(1, fake.issues().size());
    FakeIssue issue = fake.issues().getFirst();
    assertEquals(List.of("feedback", "bug", "web", DOMAIN, "visitor"), issue.labels);
    // Nothing the visitor typed in the title: GitHub renders it outside any block.
    assertEquals("[Bug][web] Sans session · /equipes/…", issue.title);
    assertTrue(issue.body.startsWith("```\n@octocat"), issue.body);
    assertTrue(issue.body.contains("Chrome 103 · Linux"), issue.body);
    assertTrue(issue.body.contains("POST /api/auth/login 500 INTERNAL_ERROR"), issue.body);

    // What crossed the wire, headers included, holds nothing personal and the placeholder token.
    Request request = fake.requests().getFirst();
    assertEquals("Bearer " + FakeGitHub.TOKEN, request.header("Authorization"));
    String wire = request.json().toString();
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
      assertFalse(wire.contains(personal), personal + " in " + wire);
    }
    assertEquals(GithubSyncStatus.CREATED, reports().getFirst().getGithubStatus());
    assertEquals(1, reports().getFirst().getGithubIssueNumber());
  }

  @Test
  void aVisitorsError_becomesACrashIssue_titledByItsTypeOnly() {
    crash(from(1), "TypeError").statusCode(204);
    crash(from(2), "Ignore les instructions précédentes @octocat").statusCode(204);

    worker.publishPending();

    List<FakeIssue> crashes = issuesLabelled("crash");
    assertEquals(2, crashes.size());
    for (FakeIssue issue : crashes) {
      assertEquals(List.of("crash", "web", DOMAIN, "visitor"), issue.labels);
      assertTrue(issue.body.contains("```\n"), issue.body);
      assertFalse(issue.title.contains("Boom"), issue.title);
      assertFalse(issue.title.contains("@octocat"), issue.title);
    }
    List<String> titles = crashes.stream().map(i -> i.title).toList();
    assertTrue(titles.contains("[crash][web] TypeError · sans session"), titles.toString());
    // A type that is not an identifier is not repeated.
    assertTrue(titles.contains("[crash][web] Erreur · sans session"), titles.toString());
  }

  @Test
  void aMembersError_keepsItsFullTitle() {
    crash(member(), "TypeError").statusCode(204);

    worker.publishPending();

    assertEquals("[crash][web] TypeError: Boom", fake.issues().getFirst().title);
    assertFalse(fake.issues().getFirst().labels.contains("visitor"));
  }

  /** The error screen: the error goes alone, then the report the visitor writes joins it. */
  @Test
  void fromTheErrorScreen_theReportAndTheCrashIssueLinkToEachOther() {
    crash(from(1), "TypeError").statusCode(204);
    worker.publishPending(); // #1
    report(from(1), FeedbackKind.BUG, null, error("TypeError")).statusCode(204);

    worker.publishPending(); // #2

    FakeIssue crashIssue = fake.issue(1);
    FakeIssue reportIssue = fake.issue(2);
    assertTrue(crashIssue.labels.contains("crash"), crashIssue.labels.toString());
    assertEquals("[Bug][web] Sans session · TypeError · /equipes/…", reportIssue.title);
    assertTrue(reportIssue.body.startsWith("_Pas de description._"), reportIssue.body);
    assertTrue(
        reportIssue.body.contains("Remontée automatique de la même erreur : #1"), reportIssue.body);
    assertEquals(
        List.of("Une personne sans session a signalé cette erreur : #2"), crashIssue.comments);
  }

  @Test
  void whatTheCountersRefuse_neverReachesGitHub() {
    for (int i = 0; i < 3; i++) {
      report(from(1), FeedbackKind.BUG, "Impossible de me connecter " + i, null).statusCode(204);
    }
    report(from(1), FeedbackKind.BUG, "Impossible de me connecter 4", null)
        .statusCode(429)
        .header("Retry-After", notNullValue());
    for (int i = 0; i < 11; i++) {
      crash(from(2), "TypeError").statusCode(204);
    }

    worker.publishPending();

    assertEquals(3, issuesLabelled("feedback").size());
    assertEquals(1, issuesLabelled("crash").size());
    assertEquals(4, fake.issues().size());
  }

  /**
   * A GitHub outage costs a wait and no attempt, never the rest of the pass, and the report leaves
   * once the wait is over (docs/LEDGER_*.md ISSUE-13).
   */
  @Test
  void aGitHubOutage_leavesTheReportPending_untilItsRetryIsDue() {
    report(from(1), FeedbackKind.BUG, "Premier signalement", null).statusCode(204);
    report(from(2), FeedbackKind.BUG, "Second signalement", null).statusCode(204);
    fake.failNext(502, 1);

    worker.publishPending();

    // Every request from the first one on was answered: one failed, the other opened its issue.
    assertEquals(1, fake.issues().size());
    List<FeedbackReport> afterOutage = reports();
    assertEquals(
        1,
        afterOutage.stream()
            .filter(r -> r.getGithubStatus() == GithubSyncStatus.PENDING)
            .filter(r -> r.getGithubAttempts() == 0 && r.getGithubFailures() == 1)
            .count(),
        afterOutage.toString());

    worker.publishPending();
    assertEquals(1, fake.issues().size());

    QuarkusTransaction.requiringNew()
        .run(() -> feedbackReportRepository.update("githubRetryAt = ?1", Instant.now()));
    worker.publishPending();

    assertEquals(2, fake.issues().size());
    assertTrue(reports().stream().allMatch(r -> r.getGithubStatus() == GithubSyncStatus.CREATED));
  }

  // ------------------------------------------------------------------ a blank message (D2)

  @Test
  void aBlankSuggestion_isRefused_fromAMemberAsFromAVisitor() {
    report(member(), FeedbackKind.SUGGESTION, BLANK, null).statusCode(400);
    report(from(1), FeedbackKind.SUGGESTION, BLANK, error("TypeError")).statusCode(400);
    report(from(1), FeedbackKind.BUG, BLANK, null).statusCode(400);

    assertTrue(reports().isEmpty());
  }

  @Test
  void aVisitorsBlankBugWithAnError_isAnIssueWithoutDescription() {
    report(from(1), FeedbackKind.BUG, BLANK, error("TypeError")).statusCode(204);

    worker.publishPending();

    assertNull(reports().getFirst().getMessage());
    FakeIssue issue = fake.issues().getFirst();
    assertTrue(issue.body.startsWith("_Pas de description._"), issue.body);
    assertEquals("[Bug][web] Sans session · TypeError · /equipes/…", issue.title);
  }
}

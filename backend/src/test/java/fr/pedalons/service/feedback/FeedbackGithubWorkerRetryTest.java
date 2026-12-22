package fr.pedalons.service.feedback;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.feedback.ErrorSignature;
import fr.pedalons.domain.feedback.FeedbackReport;
import fr.pedalons.domain.feedback.GithubRetryable;
import fr.pedalons.dto.feedback.request.ClientContextDto;
import fr.pedalons.dto.feedback.request.ClientErrorDto;
import fr.pedalons.dto.feedback.request.ErrorReportRequest;
import fr.pedalons.dto.feedback.request.FeedbackRequest;
import fr.pedalons.enums.ClientPlatform;
import fr.pedalons.enums.FeedbackKind;
import fr.pedalons.enums.GithubSyncStatus;
import fr.pedalons.infrastructure.github.FakeGitHub;
import fr.pedalons.infrastructure.github.GitHubIssueClient;
import fr.pedalons.infrastructure.json.ExternalJson;
import fr.pedalons.repository.feedback.ErrorOccurrenceRepository;
import fr.pedalons.repository.feedback.ErrorSignatureRepository;
import fr.pedalons.repository.feedback.FeedbackReportRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.io.IOException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.logging.Handler;
import java.util.logging.Level;
import java.util.logging.LogRecord;
import java.util.logging.Logger;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.mockito.AdditionalAnswers;
import tools.jackson.databind.ObjectMapper;

/**
 * What a failing GitHub costs a report or a crash (docs/LEDGER_*.md ISSUE-13): a wait that doubles,
 * never the issue itself, unless GitHub refuses the content. The real client talks to {@link
 * FakeGitHub}; time passes by moving {@code github_retry_at} back in the database.
 */
@QuarkusTest
class FeedbackGithubWorkerRetryTest extends AbstractResourceTest {

  /** The two kinds of rows the worker opens an issue for. */
  enum Row {
    REPORT,
    SIGNATURE
  }

  private static final Duration TOLERANCE = Duration.ofMillis(1);

  @InjectMock GitHubIssueClient github;

  @Inject @ExternalJson ObjectMapper externalJson;
  @Inject FeedbackGithubWorker worker;
  @Inject FeedbackReportRepository feedbackReportRepository;
  @Inject ErrorSignatureRepository errorSignatureRepository;
  @Inject ErrorOccurrenceRepository errorOccurrenceRepository;

  private FakeGitHub fake;
  private GitHubIssueClient real;

  /** Kept in a field: java.util.logging holds its loggers weakly. */
  private final Logger workerLogger = Logger.getLogger(FeedbackGithubWorker.class.getName());

  private final List<LogRecord> errors = new CopyOnWriteArrayList<>();
  private final Handler errorCollector =
      new Handler() {
        @Override
        public void publish(LogRecord record) {
          if (record.getLevel().intValue() >= Level.SEVERE.intValue()) {
            errors.add(record);
          }
        }

        @Override
        public void flush() {}

        @Override
        public void close() {}
      };

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    try {
      fake = new FakeGitHub();
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
    real = fake.client(externalJson);
    when(github.isConfigured()).thenReturn(true);
    when(github.createIssue(anyString(), anyString(), anyList()))
        .thenAnswer(AdditionalAnswers.delegatesTo(real));
    when(github.status(anyInt())).thenAnswer(AdditionalAnswers.delegatesTo(real));
    doAnswer(AdditionalAnswers.delegatesTo(real)).when(github).comment(anyInt(), anyString());
    doAnswer(AdditionalAnswers.delegatesTo(real)).when(github).reopen(anyInt());
    workerLogger.addHandler(errorCollector);
  }

  @AfterEach
  void tearDown() {
    workerLogger.removeHandler(errorCollector);
    fake.close();
  }

  // ------------------------------------------------------------------ fixtures

  private static ClientContextDto web(String version) {
    return new ClientContextDto(
        ClientPlatform.WEB,
        version,
        null,
        null,
        null,
        "Mozilla/5.0",
        "/teams/team1",
        "fr",
        "Europe/Paris",
        "team1");
  }

  private void post(String path, Object body) {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(body)
        .when()
        .post(path)
        .then()
        .statusCode(204);
  }

  private void sendReport(String message) {
    post(
        "/api/feedback", new FeedbackRequest(FeedbackKind.BUG, message, web("abc123"), null, null));
  }

  private void sendError(String version) {
    post(
        "/api/feedback/errors",
        new ErrorReportRequest(web(version), new ClientErrorDto("TypeError", "Boom", null), null));
  }

  private void send(Row kind) {
    switch (kind) {
      case REPORT -> sendReport("La page de la sortie reste blanche");
      case SIGNATURE -> sendError("abc123");
    }
  }

  /** The only row of its kind, as it is in the database. */
  private GithubRetryable read(Row kind) {
    List<? extends GithubRetryable> rows =
        QuarkusTransaction.requiringNew()
            .call(() ->
                kind == Row.REPORT
                    ? feedbackReportRepository.listAll()
                    : errorSignatureRepository.listAll());
    assertEquals(1, rows.size());
    return rows.getFirst();
  }

  private ErrorSignature signature() {
    return (ErrorSignature) read(Row.SIGNATURE);
  }

  /** The wait of every row is over. */
  private void waitsAreOver() {
    Instant past = Instant.now().minusSeconds(1);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          feedbackReportRepository.update("githubRetryAt = ?1", past);
          errorSignatureRepository.update("githubRetryAt = ?1", past);
        });
  }

  private void failAlways(int status) {
    fake.failNext(status, Integer.MAX_VALUE);
  }

  private void recover() {
    fake.failNext(0, 0);
  }

  private static void assertNoFailureLeft(GithubRetryable row) {
    assertEquals(0, row.getGithubFailures());
    assertNull(row.getGithubRetryAt());
  }

  private static void assertWaits(
      Duration wait, Instant before, Instant after, @Nullable Instant retryAt) {
    assertNotNull(retryAt);
    assertFalse(retryAt.isBefore(before.plus(wait).minus(TOLERANCE)), wait + " → " + retryAt);
    assertFalse(retryAt.isAfter(after.plus(wait).plus(TOLERANCE)), wait + " → " + retryAt);
  }

  // ------------------------------------------------------------------ what does not count

  @ParameterizedTest
  @EnumSource(Row.class)
  void aFailureThatIsNotAboutTheContent_neverGivesUp(Row kind) {
    send(kind);
    int tries = 0;
    for (int status : List.of(400, 401, 403, 404, 410, 429, 500, 502, 503)) {
      failAlways(status);
      for (int i = 0; i <= FeedbackGithubWorker.MAX_REFUSALS; i++) {
        waitsAreOver();
        worker.publishPending();
        tries++;
        GithubRetryable row = read(kind);
        assertEquals(GithubSyncStatus.PENDING, row.getGithubStatus(), "after a " + status);
        assertEquals(0, row.getGithubAttempts(), "after a " + status);
        assertEquals(tries, row.getGithubFailures(), "after a " + status);
        assertEquals(tries, fake.requests().size(), "after a " + status);
      }
    }
    assertTrue(errors.isEmpty(), errors.toString());

    recover();
    waitsAreOver();
    worker.publishPending();

    assertEquals(1, fake.issues().size());
    assertEquals(GithubSyncStatus.CREATED, read(kind).getGithubStatus());
    assertNoFailureLeft(read(kind));
  }

  @ParameterizedTest
  @EnumSource(Row.class)
  void anUnreachableGitHub_neverGivesUp(Row kind) {
    send(kind);
    fake.close();

    for (int i = 1; i <= FeedbackGithubWorker.MAX_REFUSALS + 1; i++) {
      waitsAreOver();
      worker.publishPending();
      assertEquals(i, read(kind).getGithubFailures());
    }

    assertEquals(GithubSyncStatus.PENDING, read(kind).getGithubStatus());
    assertEquals(0, read(kind).getGithubAttempts());
    assertTrue(errors.isEmpty(), errors.toString());
  }

  // ------------------------------------------------------------------ the wait

  @Test
  void theWait_doublesFromAMinuteToAnHour() {
    List<Long> minutes = List.of(1L, 2L, 4L, 8L, 16L, 32L, 60L, 60L);
    for (int i = 0; i < minutes.size(); i++) {
      assertEquals(Duration.ofMinutes(minutes.get(i)), FeedbackGithubWorker.backoff(i + 1));
    }
    assertEquals(Duration.ofHours(1), FeedbackGithubWorker.backoff(Integer.MAX_VALUE));
  }

  @ParameterizedTest
  @EnumSource(Row.class)
  void nothingIsSentBeforeTheRetryIsDue(Row kind) {
    send(kind);
    failAlways(502);

    for (int failures = 1; failures <= 8; failures++) {
      waitsAreOver();
      Instant before = Instant.now();
      worker.publishPending();
      Instant after = Instant.now();

      assertWaits(
          FeedbackGithubWorker.backoff(failures), before, after, read(kind).getGithubRetryAt());
      worker.publishPending();
      assertEquals(failures, fake.requests().size());
    }
  }

  @Test
  void waitingReports_doNotHoldBackTheNextOnes() {
    Instant later = Instant.now().plus(Duration.ofHours(1));
    QuarkusTransaction.requiringNew()
        .run(() -> {
          for (int i = 0; i < 25; i++) {
            FeedbackReport waiting = new FeedbackReport();
            waiting.setDomain(dataService.getOrCreateDefaultDomain());
            waiting.setKind(FeedbackKind.BUG);
            waiting.setPlatform(ClientPlatform.WEB);
            waiting.setContext(externalJson.createObjectNode());
            waiting.setGithubFailures(7);
            waiting.setGithubRetryAt(later);
            feedbackReportRepository.persist(waiting);
          }
        });
    sendReport("La page de la sortie reste blanche");

    worker.publishPending();

    assertEquals(1, fake.issues().size());
  }

  /** The other backend of a rolling deploy failed on the row after this one had read its id. */
  @Test
  void aRowPostponedDuringThePass_isLeftAlone() {
    sendReport("Premier signalement");
    sendReport("Second signalement");
    // doAnswer, not when(…): that would call the stub already in place, and open an issue.
    doAnswer(
            i -> {
              QuarkusTransaction.requiringNew()
                  .run(() ->
                      feedbackReportRepository.update(
                          "githubRetryAt = ?1 where githubClaimedUntil is null",
                          Instant.now().plus(Duration.ofMinutes(1))));
              return real.createIssue(i.getArgument(0), i.getArgument(1), i.getArgument(2));
            })
        .when(github)
        .createIssue(anyString(), anyString(), anyList());

    worker.publishPending();

    assertEquals(1, fake.issues().size());
  }

  // ------------------------------------------------------------------ what is given up

  @ParameterizedTest
  @EnumSource(Row.class)
  void refusedContent_isGivenUpAtTheFifthRefusal_andLoggedOnce(Row kind) {
    send(kind);
    failAlways(422);

    for (int refusals = 1; refusals < FeedbackGithubWorker.MAX_REFUSALS; refusals++) {
      waitsAreOver();
      worker.publishPending();
      assertEquals(GithubSyncStatus.PENDING, read(kind).getGithubStatus());
      assertEquals(refusals, read(kind).getGithubAttempts());
    }
    assertTrue(errors.isEmpty(), errors.toString());

    waitsAreOver();
    worker.publishPending();
    assertEquals(GithubSyncStatus.FAILED, read(kind).getGithubStatus());
    assertEquals(1, errors.size(), errors.toString());

    waitsAreOver();
    worker.publishPending();
    assertEquals(FeedbackGithubWorker.MAX_REFUSALS, fake.requests().size());
    assertEquals(1, errors.size(), errors.toString());
  }

  @ParameterizedTest
  @EnumSource(Row.class)
  void anOutageBetweenRefusals_doesNotCount(Row kind) {
    send(kind);
    for (int refusals = 1; refusals < FeedbackGithubWorker.MAX_REFUSALS; refusals++) {
      for (int status : List.of(422, 502)) {
        failAlways(status);
        waitsAreOver();
        worker.publishPending();
        assertEquals(refusals, read(kind).getGithubAttempts());
        assertEquals(GithubSyncStatus.PENDING, read(kind).getGithubStatus());
      }
    }

    failAlways(422);
    waitsAreOver();
    worker.publishPending();
    assertEquals(GithubSyncStatus.FAILED, read(kind).getGithubStatus());
  }

  // ------------------------------------------------------------------ signatures only

  @Test
  void aRegressionNotReopened_waits_andIsNeverGivenUp() {
    sendError("abc123");
    worker.publishPending(); // #1
    sendError("abc123");
    fake.close(1, Instant.now());
    worker.summarize();
    sendError("def456");
    assertEquals("def456", signature().getRegressionVersion());

    // Even a 422: there is no content of ours to give up on.
    failAlways(422);
    for (int failures = 1; failures <= FeedbackGithubWorker.MAX_REFUSALS + 1; failures++) {
      waitsAreOver();
      int sent = fake.requests().size();
      worker.publishPending();
      worker.publishPending();
      assertEquals(sent + 1, fake.requests().size());
      assertEquals(failures, signature().getGithubFailures());
      assertEquals(GithubSyncStatus.CREATED, signature().getGithubStatus());
    }
    assertTrue(fake.issue(1).closed);

    recover();
    waitsAreOver();
    worker.publishPending();

    assertFalse(fake.issue(1).closed);
    assertNull(signature().getRegressionVersion());
    assertNoFailureLeft(signature());
    assertTrue(errors.isEmpty(), errors.toString());
  }

  @Test
  void aSignatureWithoutOccurrence_staysPending_andIsPublishedWhenTheErrorComesBack() {
    sendError("abc123");
    QuarkusTransaction.requiringNew().run(() -> errorOccurrenceRepository.deleteAll());

    worker.publishPending();
    assertEquals(GithubSyncStatus.PENDING, signature().getGithubStatus());
    assertTrue(fake.requests().isEmpty(), fake.requests().toString());

    sendError("abc123");
    worker.publishPending();
    assertEquals(GithubSyncStatus.CREATED, signature().getGithubStatus());
    assertEquals(1, fake.issues().size());
  }
}

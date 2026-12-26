package fr.pedalons.service.change;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.auth.AuthSessionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.common.http.TestHTTPResource;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import jakarta.inject.Inject;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.BooleanSupplier;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-274: an open {@code GET /api/me/changes} ends with its session, and with
 * its session only. The scheduler is off in tests: each one runs {@link
 * ChangeHub#closeEndedSessions()} itself, hence this package.
 */
@QuarkusTest
class ChangeStreamSessionTest extends AbstractResourceTest {

  @TestHTTPResource("/api/me/changes")
  URL streamUrl;

  @Inject ChangeHub hub;
  @Inject AuthSessionRepository authSessionRepository;

  private final List<Stream> streams = new ArrayList<>();

  private record Opened(AuthSession session, String refresh, String access) {}

  /** A stream as a client reads it. */
  private static final class Stream {
    final List<String> lines = new CopyOnWriteArrayList<>();
    CompletableFuture<?> reader;

    boolean received(String text) {
      return lines.stream().anyMatch(l -> l.contains(text));
    }

    /** Whether the server has ended the response. */
    boolean ended() {
      return reader.isDone();
    }
  }

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @AfterEach
  void closeStreams() {
    streams.forEach(s -> s.reader.cancel(true));
    streams.clear();
  }

  /** A new session of the site for {@code user}, beside the ones already open. */
  private Opened signIn(User user) {
    String refresh = "refresh-" + UUID.randomUUID();
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AuthSession opened =
                  new AuthSession(
                      authSessionRepository
                          .getEntityManager()
                          .getReference(User.class, user.getId()),
                      TokenUtils.hashToken(refresh),
                      Instant.now().plus(Duration.ofDays(30)));
              authSessionRepository.persistAndFlush(opened);
              return opened;
            });
    return new Opened(session, refresh, testTokens.forSession(user, session));
  }

  private Stream open(String token) throws Exception {
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(streamUrl.toString()))
            .header("Accept", "text/event-stream")
            .header("Authorization", "Bearer " + token)
            .GET()
            .build();
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
    Stream stream = new Stream();
    stream.reader =
        client
            .sendAsync(request, HttpResponse.BodyHandlers.ofLines())
            .thenAccept(response -> {
              assertEquals(200, response.statusCode());
              response.body().forEach(stream.lines::add);
            });
    streams.add(stream);
    // The opening comment: once seen, the stream is registered.
    assertTrue(await(() -> stream.received("ok")), stream.lines::toString);
    assertFalse(stream.ended());
    return stream;
  }

  private static boolean await(BooleanSupplier condition) throws InterruptedException {
    long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(10);
    while (System.nanoTime() < deadline) {
      if (condition.getAsBoolean()) {
        return true;
      }
      Thread.sleep(50);
    }
    return condition.getAsBoolean();
  }

  private static void assertEnded(Stream stream) throws InterruptedException {
    assertTrue(await(stream::ended), "the stream of the ended session is still open");
  }

  /** Open, and still served: a change of the team, made now, reaches it. */
  private void assertStillServed(Stream stream) throws InterruptedException {
    String slug = "ride-" + UUID.randomUUID();
    dataService.createRide(
        team1, user1, slug, slug, Instant.now().plus(Duration.ofDays(2)), Visibility.PUBLIC);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/" + slug)
        .then()
        .statusCode(204);
    assertTrue(await(() -> stream.received(slug)), stream.lines::toString);
    assertFalse(stream.ended());
  }

  @Test
  void signingOut_endsTheStreamOfThatSessionOnly() throws Exception {
    Opened leaving = signIn(user3);
    Stream ended = open(leaving.access());
    Stream other = open(signIn(user3).access());

    given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", leaving.refresh())
        .when()
        .post("/api/auth/logout")
        .then()
        .statusCode(204);
    hub.closeEndedSessions();

    assertEnded(ended);
    assertStillServed(other);
  }

  @Test
  void signingOutEverywhere_endsEveryStreamOfThePerson_notThoseOfOthers() throws Exception {
    Opened current = signIn(user3);
    Stream first = open(current.access());
    Stream second = open(signIn(user3).access());
    Stream someoneElse = open(signIn(user2).access());

    given()
        .contentType(ContentType.JSON)
        .auth()
        .oauth2(current.access())
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(204);
    hub.closeEndedSessions();

    assertEnded(first);
    assertEnded(second);
    assertStillServed(someoneElse);
  }

  @Test
  void disconnectingAnApplication_endsItsStream_notTheSites() throws Exception {
    Stream application =
        open(testTokens.forApplication(user3, "stream-test", Set.of(OAuthScope.READ)));
    Opened site = signIn(user3);
    Stream ofTheSite = open(site.access());
    Long applicationSession =
        QuarkusTransaction.requiringNew()
            .call(() ->
                authSessionRepository
                    .find("deviceClient", AuthSession.OAUTH_CLIENT_PREFIX + "stream-test")
                    .firstResult()
                    .getId());

    given()
        .auth()
        .oauth2(site.access())
        .when()
        .delete("/api/users/me/devices/" + TsidUtils.toString(applicationSession))
        .then()
        .statusCode(204);
    hub.closeEndedSessions();

    assertEnded(application);
    assertStillServed(ofTheSite);
  }

  @Test
  void anExpiredSession_endsItsStream() throws Exception {
    Opened opened = signIn(user3);
    Stream ended = open(opened.access());
    Stream other = open(signIn(user3).access());

    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository.update(
                "expiresAt = ?2 where id = ?1",
                opened.session().getId(),
                Instant.now().minusSeconds(60)));
    hub.closeEndedSessions();

    assertEnded(ended);
    assertStillServed(other);
  }

  @Test
  void aDeletedSession_endsItsStream() throws Exception {
    Opened opened = signIn(user3);
    Stream ended = open(opened.access());
    Stream other = open(signIn(user3).access());

    QuarkusTransaction.requiringNew()
        .run(() -> authSessionRepository.deleteById(opened.session().getId()));
    hub.closeEndedSessions();

    assertEnded(ended);
    assertStillServed(other);
  }
}

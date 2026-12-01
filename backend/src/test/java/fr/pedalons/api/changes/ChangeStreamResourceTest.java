package fr.pedalons.api.changes;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.common.http.TestHTTPResource;
import java.io.IOException;
import java.net.URI;
import java.net.URL;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.TimeUnit;
import java.util.function.Predicate;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-243: {@code GET /api/me/changes} needs a login and delivers a team's
 * signals to its members only.
 */
@io.quarkus.test.junit.QuarkusTest
class ChangeStreamResourceTest extends AbstractResourceTest {

  @TestHTTPResource("/api/me/changes")
  URL streamUrl;

  private final List<String> lines = new CopyOnWriteArrayList<>();
  private CompletableFuture<?> reader;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    lines.clear();
  }

  @AfterEach
  void closeStream() {
    if (reader != null) {
      reader.cancel(true);
    }
  }

  private void open(String user) throws Exception {
    HttpRequest request =
        HttpRequest.newBuilder(URI.create(streamUrl.toString()))
            .header("Accept", "text/event-stream")
            .header("Authorization", "Bearer " + getAccessToken(user))
            .GET()
            .build();
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).build();
    reader =
        client
            .sendAsync(request, HttpResponse.BodyHandlers.ofLines())
            .thenAccept(response -> {
              assertEquals(200, response.statusCode());
              response.body().forEach(lines::add);
            });
    // The first message is the opening comment: once seen, the stream is registered. The SSE
    // format allows a field with or without a space after its colon; the server writes none.
    assertTrue(
        await(l -> l.stream().anyMatch(s -> field(s, "").equals("ok")), 10_000), lines::toString);
  }

  /** The value of an SSE line for this field ("" is a comment), the optional space removed. */
  private static String field(String line, String name) {
    if (!line.startsWith(name + ":")) {
      return "\u0000";
    }
    String value = line.substring(name.length() + 1);
    return value.startsWith(" ") ? value.substring(1) : value;
  }

  private boolean await(Predicate<List<String>> condition, long millis) throws Exception {
    long deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(millis);
    while (System.nanoTime() < deadline) {
      if (condition.test(lines)) {
        return true;
      }
      if (reader.isCompletedExceptionally()) {
        reader.get();
      }
      Thread.sleep(50);
    }
    return condition.test(lines);
  }

  private Ride ride(Team team, User by, String slug) {
    return dataService.createRide(
        team, by, slug, slug, Instant.now().plus(Duration.ofDays(2)), Visibility.PUBLIC);
  }

  private void deleteRide(String user, Team team, Ride ride) {
    given()
        .auth()
        .oauth2(getAccessToken(user))
        .when()
        .delete("/api/teams/" + team.getSlug() + "/rides/" + ride.getSlug())
        .then()
        .statusCode(204);
  }

  @Test
  void anonymous_isRefused() {
    given().when().get("/api/me/changes").then().statusCode(401);
  }

  @Test
  void member_receivesAChangeOfHerTeam_notOfAnotherTeam() throws IOException, Exception {
    Team otherTeam = dataService.createTeam(user4, "Other", "other-team", Visibility.PUBLIC);
    Ride others = ride(otherTeam, user4, "others-ride");
    Ride mine = ride(team1, user1, "my-ride");

    open(USER3);

    deleteRide(USER4, otherTeam, others);
    deleteRide(USER1, team1, mine);

    assertTrue(
        await(l -> l.stream().anyMatch(s -> field(s, "event").equals("change")), 10_000),
        lines::toString);
    assertTrue(await(l -> l.stream().anyMatch(s -> s.contains("\"slug\":\"my-ride\"")), 10_000));
    String data =
        lines.stream()
            .filter(s -> s.startsWith("data:") && s.contains("my-ride"))
            .findFirst()
            .get();
    assertTrue(data.contains("\"type\":\"RIDE\""), data);
    assertTrue(data.contains("\"team\":\"team-1\""), data);
    assertTrue(data.contains("DELETED"), data);
    // The other team's signal was sent first and must never have arrived.
    assertTrue(lines.stream().noneMatch(s -> s.contains("others-ride")), lines.toString());
  }
}

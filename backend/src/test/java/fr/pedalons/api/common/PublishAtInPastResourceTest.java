package fr.pedalons.api.common;

import static fr.pedalons.util.WallTimes.wall;
import static fr.pedalons.util.WallTimes.wallIn;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.posts.request.PostRequest;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.trips.request.StageRequest;
import fr.pedalons.dto.trips.request.TripRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A scheduled publication date already past is refused with PUBLISH_AT_IN_PAST on a ride, a trip
 * and a post, unless an update leaves the stored one as it was (docs/LEDGER_*.md WEB-349).
 */
@QuarkusTest
class PublishAtInPastResourceTest extends AbstractResourceTest {

  private static final String CODE = "PUBLISH_AT_IN_PAST";

  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private Instant past() {
    return Instant.now().minus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MINUTES);
  }

  private Instant future() {
    return Instant.now().plus(2, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MINUTES);
  }

  private ValidatableResponse send(String method, String path, Object body) {
    var spec =
        given().auth().oauth2(getAccessToken(USER1)).contentType("application/json").body(body);
    return ("PUT".equals(method) ? spec.when().put(path) : spec.when().post(path)).then();
  }

  private RideRequest ride(EventDateTime publishAt) {
    return new RideRequest(
        "Sortie programmée",
        MediaDto.builder().build(),
        wall(Instant.now().plus(10, ChronoUnit.DAYS)),
        Status.DRAFT,
        Visibility.PUBLIC,
        null,
        null,
        publishAt,
        List.of(new GroupRequest(null, "G1", null, null, null, null)),
        null);
  }

  private TripRequest trip(EventDateTime publishAt) {
    return new TripRequest(
        "Voyage programmé",
        MediaDto.builder().build(),
        wall(Instant.now().plus(30, ChronoUnit.DAYS)),
        Status.DRAFT,
        Visibility.PUBLIC,
        null,
        publishAt,
        List.of(
            StageRequest.builder()
                .name("Étape 1")
                .dateTime(wall(Instant.now().plus(30, ChronoUnit.DAYS)))
                .media(MediaDto.builder().build())
                .build()),
        null);
  }

  private PostRequest post(EventDateTime publishAt) {
    return new PostRequest(
        "Billet programmé",
        MediaDto.builder().markdown("Contenu").build(),
        wall(Instant.now().plus(7, ChronoUnit.DAYS)),
        Status.DRAFT,
        Visibility.PUBLIC,
        publishAt,
        null,
        null);
  }

  // ── Rides ────────────────────────────────────────────────────────────────────────────────────

  @Test
  void createRide_inThePast_isRefused() {
    send("POST", "/api/teams/" + team1Slug + "/rides", ride(wall(past())))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  @Test
  void createRide_inTheFuture_isAccepted() {
    send("POST", "/api/teams/" + team1Slug + "/rides", ride(wall(future()))).statusCode(201);
  }

  @Test
  void updateRide_withTheStoredOldDate_isAccepted_andAnotherOldDateRefused() {
    Instant old = past();
    var stored =
        dataService.createRide(
            team1,
            user1,
            "Ancienne",
            "ancienne",
            Instant.now().plus(10, ChronoUnit.DAYS),
            Visibility.PUBLIC,
            Status.DRAFT,
            old);
    String path = "/api/teams/" + team1Slug + "/rides/" + stored.getSlug();

    send("PUT", path, ride(wall(old))).statusCode(200);
    send("PUT", path, ride(wall(old.minus(1, ChronoUnit.DAYS))))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  // ── Trips ────────────────────────────────────────────────────────────────────────────────────

  @Test
  void createTrip_inThePast_isRefused() {
    send("POST", "/api/teams/" + team1Slug + "/trips", trip(wall(past())))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  @Test
  void updateTrip_withTheStoredOldDate_isAccepted_andAnotherOldDateRefused() {
    Instant old = past();
    var stored =
        dataService.createTrip(
            team1,
            user1,
            "Ancien voyage",
            Instant.now().plus(30, ChronoUnit.DAYS),
            Visibility.PUBLIC,
            Status.DRAFT,
            old);
    String path = "/api/teams/" + team1Slug + "/trips/" + stored.getSlug();

    send("PUT", path, trip(wall(old))).statusCode(200);
    send("PUT", path, trip(wall(old.minus(1, ChronoUnit.DAYS))))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  // ── Posts ────────────────────────────────────────────────────────────────────────────────────

  @Test
  void createPost_inThePast_isRefused() {
    send("POST", "/api/teams/" + team1Slug + "/posts", post(wall(past())))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  @Test
  void updatePost_withTheStoredOldDate_isAccepted_andAnotherOldDateRefused() {
    Instant old = past();
    var stored =
        dataService.createPost(
            team1,
            user1,
            "Ancien billet",
            Instant.now().plus(7, ChronoUnit.DAYS),
            Visibility.PUBLIC,
            Status.DRAFT,
            old);
    String path = "/api/teams/" + team1Slug + "/posts/" + stored.getSlug();

    send("PUT", path, post(wall(old))).statusCode(200);
    send("PUT", path, post(wall(old.minus(1, ChronoUnit.DAYS))))
        .statusCode(400)
        .body("code", equalTo(CODE));
  }

  // ── A zone that moves ────────────────────────────────────────────────────────────────────────

  /** Stored in Tokyo, back in the team's zone with this save: the wall time was not touched. */
  @Test
  void update_withTheStoredWallTimeInAnotherZone_isAccepted() {
    ZoneId tokyo = ZoneId.of("Asia/Tokyo");
    Instant old = past();
    Instant date = Instant.now().plus(30, ChronoUnit.DAYS);
    EventDateTime sameWall = wallIn(old, tokyo);

    var ride =
        dataService.createRide(
            team1, user1, "Tokyo", "tokyo", date, Visibility.PUBLIC, Status.DRAFT, old);
    dataService.setTimezone(ride.getId(), tokyo.getId());
    send("PUT", "/api/teams/" + team1Slug + "/rides/" + ride.getSlug(), ride(sameWall))
        .statusCode(200);

    var trip =
        dataService.createTrip(
            team1, user1, "Voyage Tokyo", date, Visibility.PUBLIC, Status.DRAFT, old);
    dataService.setTimezone(trip.getId(), tokyo.getId());
    send("PUT", "/api/teams/" + team1Slug + "/trips/" + trip.getSlug(), trip(sameWall))
        .statusCode(200);

    var post =
        dataService.createPost(
            team1, user1, "Billet Tokyo", date, Visibility.PUBLIC, Status.DRAFT, old);
    dataService.setTimezone(post.getId(), tokyo.getId());
    send("PUT", "/api/teams/" + team1Slug + "/posts/" + post.getSlug(), post(sameWall))
        .statusCode(200);
  }
}

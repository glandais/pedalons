package fr.pedalons.service.publication;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.ride.RideRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md WEB-253, lot 1: {@code RideDto.version} and {@code RideRequest.expectedVersion}.
 * A save that carries a version which is no longer the ride's is refused with 409, one that carries
 * none is not checked, and every save (a group alone, a scheduled publication) moves the version.
 * Same package as the scheduler, whose run method is package-private.
 */
@QuarkusTest
class RideVersionTest extends AbstractResourceTest {

  @Inject PublicationPublishScheduler publishScheduler;
  @Inject RideRepository rideRepository;

  // Truncated: Postgres keeps microseconds, so a finer instant would be rewritten on every save.
  private final Instant nextWeek =
      Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MINUTES);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private String rideUrl(Ride ride) {
    return "/api/teams/" + team1Slug + "/rides/" + ride.getSlug();
  }

  private long versionOf(Ride ride) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(rideUrl(ride))
        .then()
        .statusCode(200)
        .extract()
        .jsonPath()
        .getLong("version");
  }

  private RideRequest request(
      String name, Status status, String groupId, String groupName, @Nullable Long expected) {
    return new RideRequest(
        name,
        MediaDto.builder().build(),
        wall(nextWeek),
        status,
        Visibility.PUBLIC,
        null,
        null,
        null,
        List.of(new GroupRequest(groupId, groupName, null, null, null, null)),
        null,
        null,
        null,
        expected);
  }

  private ValidatableResponse put(Ride ride, RideRequest request) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .when()
        .put(rideUrl(ride))
        .then();
  }

  private record Fixture(Ride ride, String groupId) {}

  private Fixture ride() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    RideGroup group = dataService.createRideGroup(user1, ride, "G1", 0);
    return new Fixture(ride, TsidUtils.toString(group.getId()));
  }

  @Test
  void update_withTheCurrentVersion_succeeds_andReturnsTheRaisedVersion() {
    Fixture f = ride();
    long version = versionOf(f.ride());

    long returned =
        put(f.ride(), request("Sortie bis", Status.PUBLISHED, f.groupId(), "G1", version))
            .statusCode(200)
            .extract()
            .jsonPath()
            .getLong("version");

    assertTrue(returned > version, "returned " + returned + " after " + version);
    // The response carries what a read gives, so the next save is not refused as stale.
    assertEquals(returned, versionOf(f.ride()));
    put(f.ride(), request("Sortie ter", Status.PUBLISHED, f.groupId(), "G1", returned))
        .statusCode(200);
  }

  @Test
  void update_withAStaleVersion_returns409_andChangesNothing() {
    Fixture f = ride();
    long version = versionOf(f.ride());
    put(f.ride(), request("Sortie bis", Status.PUBLISHED, f.groupId(), "G1", version))
        .statusCode(200);

    put(f.ride(), request("Écrasée", Status.PUBLISHED, f.groupId(), "G1", version))
        .statusCode(409)
        .body("code", equalTo("RIDE_VERSION_CONFLICT"));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get(rideUrl(f.ride()))
        .then()
        .statusCode(200)
        .body("name", equalTo("Sortie bis"));
  }

  @Test
  void update_withoutExpectedVersion_isNotChecked() {
    Fixture f = ride();
    put(f.ride(), request("Sortie bis", Status.PUBLISHED, f.groupId(), "G1", null)).statusCode(200);
    put(f.ride(), request("Sortie ter", Status.PUBLISHED, f.groupId(), "G1", null)).statusCode(200);
  }

  /**
   * The groups hang off the ride without touching its row: the version moves all the same. A first
   * save normalises the fixture (timezone, end date), so the second one changes nothing but a group
   * and only the forced increment can raise the version.
   */
  @Test
  void update_whereOnlyAGroupChanges_raisesTheVersion() {
    Fixture f = ride();
    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "G1", null)).statusCode(200);
    long version = versionOf(f.ride());

    long returned =
        put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "Renommé", version))
            .statusCode(200)
            .extract()
            .jsonPath()
            .getLong("version");

    assertEquals(version + 1, returned);
    assertEquals(returned, versionOf(f.ride()));
    // So the copy of someone who read before is now stale.
    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "Autre", version))
        .statusCode(409)
        .body("code", equalTo("RIDE_VERSION_CONFLICT"));
  }

  private Instant updatedAtOf(Ride ride) {
    return QuarkusTransaction.requiringNew()
        .call(() -> rideRepository.findById(ride.getId()).getUpdatedAt());
  }

  /**
   * docs/LEDGER_*.md API-23: a save that changes a group alone moves {@code updatedAt} with the
   * version, so {@code ?updatedSince=} reports the ride — the forced increment alone would write
   * the version column only.
   */
  @Test
  void update_whereOnlyAGroupChanges_movesUpdatedAtWithTheVersion() {
    Fixture f = ride();
    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "G1", null)).statusCode(200);
    long version = versionOf(f.ride());
    Instant before = updatedAtOf(f.ride());

    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "Renommé", version))
        .statusCode(200);

    assertEquals(version + 1, versionOf(f.ride()));
    Instant after = updatedAtOf(f.ride());
    assertTrue(after.isAfter(before), before + " then " + after);
  }

  /** The end date is derived: a background rewrite of it is not an edit of the ride. */
  @Test
  void refreshingTheEnd_doesNotMoveTheVersion() {
    Fixture f = ride();
    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "G1", null)).statusCode(200);
    long version = versionOf(f.ride());

    QuarkusTransaction.requiringNew()
        .run(() -> {
          Ride ride = rideRepository.findById(f.ride().getId());
          ride.setEndDateTime(ride.getDateTime().plus(9, ChronoUnit.HOURS));
        });

    assertEquals(version, versionOf(f.ride()));
    put(f.ride(), request("Sortie", Status.PUBLISHED, f.groupId(), "G1", version)).statusCode(200);
  }

  /** The version in the response of a creation is the stored one: the first save can follow. */
  @Test
  void create_returnsTheStoredVersion_soTheFirstSaveFollows() {
    RideRequest created = request("Neuve", Status.DRAFT, null, "G1", null);
    var json =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(created)
            .when()
            .post("/api/teams/" + team1Slug + "/rides")
            .then()
            .statusCode(201)
            .extract()
            .jsonPath();
    long returned = json.getLong("version");
    String slug = json.getString("slug");
    String groupId = json.getString("groups[0].id");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/" + slug)
        .then()
        .statusCode(200)
        .body("version", equalTo((int) returned));
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request("Neuve", Status.DRAFT, groupId, "G1", returned))
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + slug)
        .then()
        .statusCode(200);
  }

  /** A scheduled publication that ran since the sheet was opened makes its next save fail. */
  @Test
  void scheduledPublication_raisesTheVersion_soAStaleSaveFails() {
    Ride ride =
        dataService.createRide(
            team1,
            user1,
            "Programmée",
            "programmee",
            nextWeek,
            Visibility.PUBLIC,
            Status.DRAFT,
            Instant.now().minusSeconds(3600));
    RideGroup group = dataService.createRideGroup(user1, ride, "G1", 0);
    String groupId = TsidUtils.toString(group.getId());
    long version = versionOf(ride);

    publishScheduler.autoPublishPublications();

    assertTrue(versionOf(ride) > version);
    put(ride, request("Programmée", Status.DRAFT, groupId, "G1", version))
        .statusCode(409)
        .body("code", equalTo("RIDE_VERSION_CONFLICT"));
    assertEquals(
        Status.PUBLISHED, rideRepository.findById(ride.getId()).getStatus(), "still published");
  }
}

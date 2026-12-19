package fr.pedalons.service.publication;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.trips.request.StageRequest;
import fr.pedalons.dto.trips.request.TripRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.trip.TripRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code TripDto.version} and {@code TripRequest.expectedVersion} (docs/LEDGER_*.md API-300), as {@link
 * RideVersionTest} holds them for a ride: the trip sheet saves a draft as it goes, and must not
 * overwrite someone else's save in silence.
 */
@QuarkusTest
class TripVersionTest extends AbstractResourceTest {

  @Inject TripRepository tripRepository;
  @Inject PublicationPublishScheduler publishScheduler;

  private final Instant nextWeek =
      Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.setTeamModules(team1, true, true);
  }

  private TripRequest request(
      String name,
      Status status,
      @Nullable String stageId,
      String stageName,
      @Nullable Long expected) {
    return new TripRequest(
        name,
        MediaDto.builder().build(),
        wall(nextWeek),
        status,
        Visibility.PUBLIC,
        null,
        null,
        List.of(
            StageRequest.builder()
                .id(stageId)
                .name(stageName)
                .dateTime(wall(nextWeek))
                .media(MediaDto.builder().build())
                .build()),
        null,
        null,
        null,
        expected);
  }

  private String url(String slug) {
    return "/api/teams/" + team1Slug + "/trips/" + slug;
  }

  private JsonPath create(Status status) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request("Voyage", status, null, "J1", null))
        .post("/api/teams/" + team1Slug + "/trips")
        .then()
        .statusCode(201)
        .extract()
        .jsonPath();
  }

  private ValidatableResponse put(String slug, TripRequest request) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(request)
        .put(url(slug))
        .then();
  }

  private JsonPath read(String slug) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .get(url(slug))
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  @Test
  void aCreation_returnsTheStoredVersion_soTheFirstSaveFollows() {
    JsonPath trip = create(Status.DRAFT);
    String slug = trip.getString("slug");
    String stage = trip.getString("stages[0].id");
    long version = trip.getLong("version");
    assertEquals(version, read(slug).getLong("version"));

    long next =
        put(slug, request("Voyage bis", Status.DRAFT, stage, "J1", version))
            .statusCode(200)
            .extract()
            .jsonPath()
            .getLong("version");
    assertTrue(next > version, next + " after " + version);
    assertEquals(next, read(slug).getLong("version"));
  }

  @Test
  void aStaleVersion_returns409_andChangesNothing() {
    JsonPath trip = create(Status.PUBLISHED);
    String slug = trip.getString("slug");
    String stage = trip.getString("stages[0].id");
    long version = trip.getLong("version");
    put(slug, request("Voyage bis", Status.PUBLISHED, stage, "J1", version)).statusCode(200);

    put(slug, request("Écrasé", Status.PUBLISHED, stage, "Écrasée", version))
        .statusCode(409)
        .body("code", equalTo("TRIP_VERSION_CONFLICT"));

    JsonPath after = read(slug);
    assertEquals("Voyage bis", after.getString("name"));
    assertEquals("J1", after.getString("stages[0].name"));
  }

  @Test
  void withoutExpectedVersion_nothingIsChecked() {
    JsonPath trip = create(Status.PUBLISHED);
    String slug = trip.getString("slug");
    String stage = trip.getString("stages[0].id");
    put(slug, request("Voyage bis", Status.PUBLISHED, stage, "J1", null)).statusCode(200);
    put(slug, request("Voyage ter", Status.PUBLISHED, stage, "J1", null)).statusCode(200);
  }

  /** The stages hang off the trip without touching its row: the version moves all the same. */
  @Test
  void aChangedStageAlone_raisesTheVersion_andUpdatedAt() {
    JsonPath trip = create(Status.PUBLISHED);
    String slug = trip.getString("slug");
    String stage = trip.getString("stages[0].id");
    // A first save settles what the creation left to write
    put(slug, request("Voyage", Status.PUBLISHED, stage, "J1", null)).statusCode(200);
    JsonPath before = read(slug);
    long version = before.getLong("version");

    long returned =
        put(slug, request("Voyage", Status.PUBLISHED, stage, "Renommée", version))
            .statusCode(200)
            .extract()
            .jsonPath()
            .getLong("version");

    JsonPath after = read(slug);
    assertEquals(version + 1, returned);
    assertEquals(returned, after.getLong("version"));
    assertTrue(
        Instant.parse(after.getString("updatedAt"))
            .isAfter(Instant.parse(before.getString("updatedAt"))));
  }

  /** What happens around the trip is not an edit of it: no false « modifié ailleurs ». */
  @Test
  void aRegistration_orARecomputedEnd_leavesTheVersionAlone() {
    JsonPath trip = create(Status.PUBLISHED);
    String slug = trip.getString("slug");
    long version = read(slug).getLong("version");

    int joined =
        given()
            .auth()
            .oauth2(getAccessToken(USER3))
            .contentType("application/json")
            .post(url(slug) + "/join")
            .statusCode();
    assertEquals(2, joined / 100, "joined: " + joined);
    long id = TsidUtils.toLong(trip.getString("id"));
    QuarkusTransaction.requiringNew()
        .run(() -> {
          Trip stored = tripRepository.findById(id);
          stored.setEndDateTime(stored.getDateTime().plus(9, ChronoUnit.HOURS));
        });

    assertEquals(version, read(slug).getLong("version"));
  }

  /** A scheduled publication that ran since the sheet was opened makes its next save fail. */
  @Test
  void aScheduledPublication_raisesTheVersion_soAStaleSaveFails() {
    JsonPath trip = create(Status.DRAFT);
    String slug = trip.getString("slug");
    String stage = trip.getString("stages[0].id");
    long id = TsidUtils.toLong(trip.getString("id"));
    QuarkusTransaction.requiringNew()
        .run(() -> tripRepository.findById(id).setPublishAt(Instant.now().minusSeconds(3600)));
    long version = read(slug).getLong("version");

    publishScheduler.autoPublishPublications();

    put(slug, request("Voyage", Status.DRAFT, stage, "J1", version))
        .statusCode(409)
        .body("code", equalTo("TRIP_VERSION_CONFLICT"));
    assertEquals("PUBLISHED", read(slug).getString("status"));
  }

  /** A draft is saved before its stages have their names: the address follows until it is out. */
  @Test
  void aStageOfADraft_takesTheAddressOfItsName_thatOfAPublishedTripKeepsIt() {
    JsonPath draft = create(Status.DRAFT);
    String slug = draft.getString("slug");
    String stage = draft.getString("stages[0].id");
    assertEquals("j1", draft.getString("stages[0].slug"));

    // Published by the very save that names it: the name counts
    JsonPath published =
        put(slug, request("Voyage", Status.PUBLISHED, stage, "Brest Roscoff", null))
            .statusCode(200)
            .extract()
            .jsonPath();
    assertEquals("brest-roscoff", published.getString("stages[0].slug"));

    JsonPath renamed =
        put(slug, request("Voyage", Status.PUBLISHED, stage, "Autre nom", null))
            .statusCode(200)
            .extract()
            .jsonPath();
    assertEquals("brest-roscoff", renamed.getString("stages[0].slug"));
  }

  @Test
  void aStageOfADraft_renamedToTheSameAddress_keepsIt() {
    JsonPath draft = create(Status.DRAFT);
    JsonPath saved =
        put(
                draft.getString("slug"),
                request("Voyage", Status.DRAFT, draft.getString("stages[0].id"), "j1 !", null))
            .statusCode(200)
            .extract()
            .jsonPath();
    assertEquals("j1", saved.getString("stages[0].slug"));
  }
}

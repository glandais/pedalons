package fr.pedalons.api.publications;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.enums.AdType;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * docs/LEDGER_*.md API-23: {@code updatedAt} on every row of the team-entity listings, and the
 * {@code ?updatedSince=} filter on them — inclusive, read like {@code from} (an ISO-8601 instant
 * with 'Z' or an offset, anything else a 400), narrowing and never widening.
 *
 * <p>No sleep: the bounds are read from the {@code updatedAt} the lists return, so they are the
 * stored microseconds exactly.
 */
@QuarkusTest
class UpdatedSinceResourceTest extends AbstractResourceTest {

  private Instant nextWeek;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    nextWeek = Instant.now().plus(7, ChronoUnit.DAYS).truncatedTo(ChronoUnit.MINUTES);
  }

  private String teamPublications() {
    return "/api/teams/" + team1Slug + "/publications";
  }

  private String teamRoutes() {
    return "/api/teams/" + team1Slug + "/routes";
  }

  private String teamAds() {
    return "/api/teams/" + team1Slug + "/classifieds";
  }

  private RequestSpecification as(String user) {
    return given().auth().oauth2(getAccessToken(user));
  }

  /** The {@code updatedAt} of the row named {@code name} in the list at {@code path}. */
  private Instant updatedAtOf(String path, String listKey, String name) {
    String value =
        as(USER1)
            .when()
            .get(path)
            .then()
            .statusCode(200)
            .extract()
            .jsonPath()
            .getString(listKey + ".find { it.name == '" + name + "' }.updatedAt");
    return Instant.parse(value);
  }

  private List<String> namesSince(String user, String path, String listKey, String updatedSince) {
    return as(user)
        .queryParam("updatedSince", updatedSince)
        .when()
        .get(path)
        .then()
        .statusCode(200)
        .extract()
        .jsonPath()
        .getList(listKey + ".name", String.class);
  }

  private record TwoRides(Ride older, Instant newer) {}

  /**
   * Two rides of team 1, « Ancienne » written before « Récente »; returns the first and the
   * second's updatedAt.
   */
  private TwoRides twoRides() {
    Ride older = dataService.createRide(team1, user1, "Ancienne", "ancienne", nextWeek);
    dataService.createRide(team1, user1, "Récente", "recente", nextWeek.plusSeconds(60));
    Instant olderAt = updatedAtOf(teamPublications(), "publications", "Ancienne");
    Instant newer = updatedAtOf(teamPublications(), "publications", "Récente");
    assertTrue(olderAt.isBefore(newer), olderAt + " then " + newer);
    return new TwoRides(older, newer);
  }

  // --- updatedAt on every row -------------------------------------------------------------------

  @Test
  void withoutTheFilter_everyRowCarriesUpdatedAt_inBothViews() {
    Ride ride = dataService.createRide(team1, user1, "Sortie", "sortie", nextWeek);
    dataService.createPost(team1, user1, "Billet", nextWeek);
    dataService.createTrip(team1, user1, "Voyage", nextWeek);
    dataService.createRoute(team1, user1, "Boucle");
    dataService.createRideGroup(user1, ride, "G1");

    for (String view : List.of("FULL", "COMPACT")) {
      as(USER1)
          .queryParam("view", view)
          .when()
          .get(teamPublications())
          .then()
          .statusCode(200)
          .body("publications", not(empty()))
          .body("publications.updatedAt", everyItem(notNullValue()));
      as(USER1)
          .queryParam("view", view)
          .when()
          .get(teamRoutes())
          .then()
          .statusCode(200)
          .body("total", equalTo(1))
          .body("routes.updatedAt", everyItem(notNullValue()));
    }
  }

  // --- reading the parameter --------------------------------------------------------------------

  private List<String> everyListing() {
    return List.of(
        teamPublications(),
        "/api/publications",
        "/api/users/me/participations",
        teamRoutes(),
        "/api/routes",
        teamAds());
  }

  @Test
  void anEmptyValue_countsAsOmitted_onEveryListing() {
    // Quarkus REST hands an empty parameter over as null: no filter, like every other one.
    for (String path : everyListing()) {
      as(USER1).queryParam("updatedSince", "").when().get(path).then().statusCode(200);
    }
    twoRides();
    as(USER1)
        .queryParam("updatedSince", "")
        .when()
        .get(teamPublications())
        .then()
        .statusCode(200)
        .body("total", equalTo(2));
  }

  @Test
  void malformedValues_areA400_onEveryListing() {
    // A date alone, and a time without an offset.
    for (String path : everyListing()) {
      for (String value : List.of("2026-12-14", "2026-12-14T10:00:00")) {
        as(USER1)
            .queryParam("updatedSince", value)
            .when()
            .get(path)
            .then()
            .statusCode(400)
            .body("code", equalTo("BAD_REQUEST"));
      }
      // An unencoded '+' that became a space on the way: never guessed back.
      as(USER1)
          .urlEncodingEnabled(false)
          .when()
          .get(path + "?updatedSince=2026-12-14T11:00:00%2001:00")
          .then()
          .statusCode(400)
          .body("code", equalTo("BAD_REQUEST"));
    }
  }

  @Test
  void aFutureInstant_isNoError_andYieldsNothing() {
    twoRides();
    String future = Instant.now().plus(1, ChronoUnit.DAYS).toString();

    as(USER1)
        .queryParam("updatedSince", future)
        .when()
        .get(teamPublications())
        .then()
        .statusCode(200)
        .body("total", equalTo(0))
        .body("publications", hasSize(0));
  }

  @Test
  void offsets_nameTheSameInstant_asZ() {
    Instant newer = twoRides().newer();
    DateTimeFormatter iso = DateTimeFormatter.ISO_OFFSET_DATE_TIME;
    String plusOne = newer.atOffset(ZoneOffset.ofHours(1)).format(iso);
    String minusOne = newer.atOffset(ZoneOffset.ofHours(-1)).format(iso);

    assertTrue(plusOne.contains("+01:00"), plusOne);
    List<String> withZ = namesSince(USER1, teamPublications(), "publications", newer.toString());
    List<String> withMinus = namesSince(USER1, teamPublications(), "publications", minusOne);
    List<String> withPlus =
        as(USER1)
            .urlEncodingEnabled(false)
            .when()
            .get(teamPublications() + "?updatedSince=" + plusOne.replace("+", "%2B"))
            .then()
            .statusCode(200)
            .extract()
            .jsonPath()
            .getList("publications.name", String.class);

    assertEquals(List.of("Récente"), withZ);
    assertEquals(withZ, withMinus);
    assertEquals(withZ, withPlus);
  }

  // --- what the filter keeps --------------------------------------------------------------------

  /** Equal to a row's updatedAt keeps that row: the bound is inclusive, like {@code from}. */
  @Test
  void theBound_isInclusive() {
    Instant newer = twoRides().newer();

    assertEquals(
        List.of("Récente"),
        namesSince(USER1, teamPublications(), "publications", newer.toString()));
    assertEquals(
        List.of(),
        namesSince(
            USER1,
            teamPublications(),
            "publications",
            newer.plus(1, ChronoUnit.MICROS).toString()));
  }

  @Test
  void publications_ofATeam_andAcrossTeams() {
    Instant newer = twoRides().newer();

    assertEquals(
        List.of("Récente"),
        namesSince(USER3, teamPublications(), "publications", newer.toString()));
    assertEquals(
        List.of("Récente"),
        namesSince(USER3, "/api/publications", "publications", newer.toString()));
  }

  @Test
  void myParticipations() {
    Ride older = dataService.createRide(team1, user1, "Ancienne", "ancienne", nextWeek);
    Ride newer =
        dataService.createRide(team1, user1, "Récente", "recente", nextWeek.plusSeconds(60));
    RideGroup olderGroup = dataService.createRideGroup(user1, older, "G");
    RideGroup newerGroup = dataService.createRideGroup(user1, newer, "G");
    dataService.createParticipation(olderGroup, user3);
    dataService.createParticipation(newerGroup, user3);
    Instant bound = updatedAtOf(teamPublications(), "publications", "Récente");

    assertEquals(
        List.of("Récente"),
        namesSince(USER3, "/api/users/me/participations", "publications", bound.toString()));
  }

  @Test
  void routes_ofATeam_andAcrossTeams() {
    dataService.createRoute(team1, user1, "Boucle ancienne");
    dataService.createRoute(team1, user1, "Boucle récente");
    Instant older = updatedAtOf(teamRoutes(), "routes", "Boucle ancienne");
    Instant newer = updatedAtOf(teamRoutes(), "routes", "Boucle récente");
    assertTrue(older.isBefore(newer), older + " then " + newer);

    assertEquals(
        List.of("Boucle récente"), namesSince(USER3, teamRoutes(), "routes", newer.toString()));
    assertEquals(
        List.of("Boucle récente"), namesSince(USER3, "/api/routes", "routes", newer.toString()));
  }

  @Test
  void ads() {
    dataService.createAd(team1, user1, "Cadre ancien", AdType.SALE);
    Ad newerAd = dataService.createAd(team1, user1, "Cadre récent", AdType.SALE);
    Instant older = updatedAtOf(teamAds(), "ads", "Cadre ancien");
    Instant newer = updatedAtOf(teamAds(), "ads", newerAd.getName());
    assertTrue(older.isBefore(newer), older + " then " + newer);

    assertEquals(List.of("Cadre récent"), namesSince(USER3, teamAds(), "ads", newer.toString()));
  }

  /**
   * A deletion writes the row: a team admin, whose team list already shows the deleted rows, gets
   * it back flagged; a member gets nothing more than before. Never a tombstone for the others.
   */
  @Test
  void aDeletionAfterTheBound_reachesTheAdmin_flagged_andNoOneElse() {
    TwoRides rides = twoRides();
    Instant newer = rides.newer();
    // Flags the managed row: the deletion is a write of the ride, after the bound.
    dataService.deleteRide(rides.older());

    as(USER1)
        .queryParam("updatedSince", newer.toString())
        .when()
        .get(teamPublications())
        .then()
        .statusCode(200)
        .body("total", equalTo(2))
        .body("publications.find { it.name == 'Ancienne' }.deleted", equalTo(true))
        .body("publications.find { it.name == 'Récente' }.deleted", equalTo(false));

    assertEquals(
        List.of("Récente"),
        namesSince(USER3, teamPublications(), "publications", newer.toString()));
    // The cross-team list never includes the deleted rows, not even for the admin.
    assertEquals(
        List.of("Récente"),
        namesSince(USER1, "/api/publications", "publications", newer.toString()));
  }

  @Test
  void aDeletedRoute_reachesTheAdmin_unlessExcludeDeleted() {
    Route older = dataService.createRoute(team1, user1, "Boucle ancienne");
    dataService.createRoute(team1, user1, "Boucle récente");
    Instant newer = updatedAtOf(teamRoutes(), "routes", "Boucle récente");
    dataService.deleteManagedRoute(older);

    as(USER1)
        .queryParam("updatedSince", newer.toString())
        .when()
        .get(teamRoutes())
        .then()
        .statusCode(200)
        .body("total", equalTo(2))
        .body("routes.find { it.name == 'Boucle ancienne' }.deleted", equalTo(true));
    as(USER1)
        .queryParam("updatedSince", newer.toString())
        .queryParam("excludeDeleted", true)
        .when()
        .get(teamRoutes())
        .then()
        .statusCode(200)
        .body("routes.name", contains("Boucle récente"));
    assertEquals(
        List.of("Boucle récente"), namesSince(USER3, teamRoutes(), "routes", newer.toString()));
  }
}

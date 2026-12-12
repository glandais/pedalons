package fr.pedalons.api.routes;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.FakeRouteGeneratorGateway;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob;
import fr.pedalons.util.NetworkEdgesSeeder;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code GET /api/teams/{slug}/route-generator/catalog} (docs/LEDGER_*.md API-207, lot 7): the
 * loops of the nightly catalog, prepared here by a real pass of {@link RouteGeneratorCatalogJob}
 * on the engine in memory ({@link FakeRouteGeneratorGateway}). The shape, the band served, a start
 * that moved, and who may read it: the rights of the generation, and never another team's rows.
 */
@QuarkusTest
class RouteGeneratorCatalogResourceTest extends AbstractResourceTest {

  private static final double LAT = 47.2;
  private static final double LON = -1.5;

  @Inject RouteGeneratorCatalogJob job;
  @Inject TeamRepository teamRepository;
  @Inject NetworkEdgesSeeder seeder;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    FakeRouteGeneratorGateway.reset();
    FakeRouteDetailsClient.reset();
    job.setEnabledForTest(null);
    setTeamLocation(team1, LAT, LON);
    FakeRouteGeneratorGateway.markReady(TsidUtils.toString(team1.getId()), "digest");
  }

  @AfterEach
  void restore() {
    job.setEnabledForTest(null);
    FakeRouteGeneratorGateway.reset();
    FakeRouteDetailsClient.reset();
  }

  private void setTeamLocation(Team team, double lat, double lon) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            teamRepository
                .findById(team.getId())
                .setGeometry(
                    org.geolatte.geom.builder.DSL.point(
                        org.geolatte.geom.crs.CoordinateReferenceSystems.WGS84,
                        org.geolatte.geom.builder.DSL.g(lon, lat))));
  }

  private void prepare() {
    job.runOnce(Instant.now(), RouteGeneratorCatalogJob.Options.nightly());
  }

  private ValidatableResponse get(String user, String slug, String query) {
    var spec = given();
    if (user != null) {
      spec = spec.auth().oauth2(getAccessToken(user));
    }
    return spec.when()
        .get("/api/teams/" + slug + "/route-generator/catalog" + (query == null ? "" : query))
        .then();
  }

  // ---------------------------------------------------------------- what is served

  @Test
  void theEightLoopsOfTheBandAreServedByBearing() {
    prepare();
    get(USER1, team1Slug, "?type=ROAD&distanceKm=50")
        .statusCode(200)
        .body("type", equalTo("ROAD"))
        .body("distanceKm", equalTo(50))
        .body("start.lat", equalTo((float) LAT))
        .body("start.lng", equalTo((float) LON))
        .body("preparedAt", notNullValue())
        .body("routes", hasSize(8))
        .body("routes.bearing", equalTo(List.of("N", "NE", "E", "SE", "S", "SW", "W", "NW")))
        .body("routes[0].route.polyline", notNullValue())
        .body("routes[0].route.teamShare", notNullValue())
        .body("routes[0].route.bounds.minLat", notNullValue());
  }

  @Test
  void readingCallsNoEngine() {
    prepare();
    long before = FakeRouteGeneratorGateway.CALLS.size();
    get(USER1, team1Slug, "?distanceKm=80").statusCode(200).body("routes", hasSize(8));
    assertEquals(before, FakeRouteGeneratorGateway.CALLS.size());
  }

  @Test
  void theBandNearestTheDistanceIsServed() {
    prepare();
    get(USER1, team1Slug, null).statusCode(200).body("distanceKm", equalTo(50));
    get(USER1, team1Slug, "?distanceKm=70").statusCode(200).body("distanceKm", equalTo(80));
    // a tie goes to the shorter band
    get(USER1, team1Slug, "?distanceKm=95").statusCode(200).body("distanceKm", equalTo(80));
    get(USER1, team1Slug, "?distanceKm=200").statusCode(200).body("distanceKm", equalTo(110));
    get(USER1, team1Slug, "?distanceKm=10").statusCode(200).body("distanceKm", equalTo(50));
  }

  @Test
  void aDistanceOutOfBoundsIsRefused() {
    get(USER1, team1Slug, "?distanceKm=5").statusCode(400).body("code", equalTo("VALIDATION"));
    get(USER1, team1Slug, "?distanceKm=250").statusCode(400).body("code", equalTo("VALIDATION"));
  }

  @Test
  void nothingPreparedIsAnEmptyAnswer() {
    get(USER1, team1Slug, "?distanceKm=50")
        .statusCode(200)
        .body("routes", hasSize(0))
        .body("preparedAt", nullValue())
        .body("start.lat", equalTo((float) LAT));
  }

  @Test
  void mtbAndAGravelTheTeamDoesNotRideAreEmpty() {
    prepare();
    get(USER1, team1Slug, "?type=MTB").statusCode(200).body("routes", hasSize(0));
    get(USER1, team1Slug, "?type=GRAVEL").statusCode(200).body("routes", hasSize(0));
  }

  @Test
  void aStartMovedSinceTheNightIsEmpty_aFewMetresIsNot() {
    prepare();
    // about 110 m north: the same start
    setTeamLocation(team1, LAT + 0.001, LON);
    get(USER1, team1Slug, null).statusCode(200).body("routes", hasSize(8));
    // about 1.1 km: another start
    setTeamLocation(team1, LAT + 0.01, LON);
    get(USER1, team1Slug, null)
        .statusCode(200)
        .body("routes", hasSize(0))
        .body("start.lat", equalTo((float) (LAT + 0.01)));
  }

  @Test
  void aCatalogSwitchedOffIsEmpty() {
    prepare();
    job.setEnabledForTest(false);
    get(USER1, team1Slug, null).statusCode(200).body("routes", hasSize(0));
  }

  @Test
  void aTeamWithoutStartHasNone() {
    get(USER2, team2Slug, null)
        .statusCode(200)
        .body("start", nullValue())
        .body("routes", hasSize(0));
  }

  // ---------------------------------------------------------------- who may read

  @Test
  void rights() {
    prepare();
    get(null, team1Slug, null).statusCode(401);
    get(USER1, "nope", null).statusCode(404);
    Domain other = dataService.createDomain("other.test", "Other", "http://other.test");
    User otherUser = dataService.createUser(other, "someone@other.test", "Someone");
    dataService.createTeam(other, otherUser, "Elsewhere", "elsewhere", Visibility.PUBLIC);
    get(USER1, "elsewhere", null).statusCode(404);
    // not a member, and a member who may not create routes
    get(USER4, team1Slug, null).statusCode(403);
    get(USER3, team1Slug, null).statusCode(403);
    get(USER2, team1Slug, null).statusCode(200).body("routes", hasSize(8));
    dataService.createPlatformAdminUser("platform@example.com", "Platform Admin");
    get("platform", team1Slug, null).statusCode(200).body("routes", hasSize(8));
  }

  @Test
  void anotherTeamsLoopsNeverComeOut_evenFromTheSameStart() {
    setTeamLocation(team2, LAT, LON);
    prepare();
    // team2 has no overlay: nothing was prepared for it, and team1's rows are not served there
    get(USER2, team2Slug, null).statusCode(200).body("routes", hasSize(0));
    get(USER2, team1Slug, null).statusCode(200).body("routes", hasSize(8));
  }

  @Test
  void aTeamWhoseQuotaIsSpentIsRefused_aNonMemberLearnsNothingOfIt() {
    prepare();
    dataService.setTeamTier(team1, TeamTier.FREE);
    dataService.addPlannerSaves(user1, team1, 20, Instant.now());
    get(USER1, team1Slug, null)
        .statusCode(403)
        .body("code", equalTo("PLANNER_QUOTA_REACHED"))
        .body("errorDetails.scope", equalTo("TEAM"));
    get(USER4, team1Slug, null).statusCode(403).body("code", not("PLANNER_QUOTA_REACHED"));
  }
}

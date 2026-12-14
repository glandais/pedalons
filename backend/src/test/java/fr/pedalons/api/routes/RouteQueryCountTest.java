package fr.pedalons.api.routes;

import static io.restassured.RestAssured.given;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractQueryCountTest;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.domain.route.TrackSurfaceDocument.SurfaceRange;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.util.GpsSyncTestData;
import fr.pedalons.util.QueryStats;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Database-cost budget for the route list endpoints.
 *
 * <p>Routes carry a GPX track with its point array, so a list row that touched the track would move
 * a lot more than a few extra entities. See {@link AbstractQueryCountTest}.
 */
@QuarkusTest
class RouteQueryCountTest extends AbstractQueryCountTest {

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  @Inject GpxTrackRepository trackRepository;

  @Inject GpsSyncTestData sync;

  private void seedRoutes(int count) {
    for (int i = 0; i < count; i++) {
      dataService.createRoute(team1, user1, "Budget Route " + i, Visibility.PUBLIC);
    }
  }

  @Test
  void listTeamRoutes_costDoesNotScaleWithRowCount() {
    seedRoutes(LARGE_PAGE);
    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/routes", asUser1(), "/api/teams/" + team1Slug + "/routes");
  }

  @Test
  void listTeamRoutes_lastUsed_costDoesNotScaleWithRowCount() {
    java.time.Instant base = java.time.Instant.now().plus(java.time.Duration.ofDays(1));
    for (int i = 0; i < LARGE_PAGE; i++) {
      Route route = dataService.createRoute(team1, user1, "Used Route " + i, Visibility.PUBLIC);
      var other =
          dataService.createRide(
              team1, user1, "Other " + i, "other-" + i, base.plusSeconds(i * 3600L + 60));
      var group = dataService.createRideGroup(user1, other, "G " + i);
      dataService.setRideGroupRoute(group, route);
    }
    List<String> used =
        asUser1()
            .get()
            .when()
            .get("/api/teams/" + team1Slug + "/routes?size=" + SMALL_PAGE)
            .then()
            .statusCode(200)
            .extract()
            .path("routes.lastUsedAt");
    assertEquals(SMALL_PAGE, used.size());
    used.forEach(u -> assertTrue(u != null));

    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/routes (lastUsedAt)",
        asUser1(),
        "/api/teams/" + team1Slug + "/routes");
    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/routes?sortBy=LAST_USED",
        asUser1(),
        "/api/teams/" + team1Slug + "/routes?sortBy=LAST_USED");
  }

  /**
   * Docs/LEDGER_*.md API-270: the scopes of an application's token are read from its session, which
   * the token's own resolution already loads, and the list lookups stay per page: the list costs the
   * same number of statements with an application's token as with the site's.
   */
  @Test
  void listAllRoutes_applicationTokenCostsTheSameAsTheSite() {
    seedRoutes(LARGE_PAGE);
    String site = getAccessToken(USER1);
    String application =
        testTokens.forApplication(user1, "budget-app", fr.pedalons.enums.OAuthScope.ALL);
    String url = "/api/routes" + (("/api/routes").contains("?") ? "&" : "?") + "size=" + LARGE_PAGE;
    // Warm both: a token's first call also resolves its session.
    given().auth().oauth2(site).when().get(url).then().statusCode(200);
    given().auth().oauth2(application).when().get(url).then().statusCode(200);

    long withSite =
        queryStats.measure(
            "listAllRoutes [site token]",
            () -> given().auth().oauth2(site).when().get(url).then().statusCode(200));
    long withApplication =
        queryStats.measure(
            "listAllRoutes [application token]",
            () -> given().auth().oauth2(application).when().get(url).then().statusCode(200));

    org.junit.jupiter.api.Assertions.assertEquals(
        withSite,
        withApplication,
        "An application's token must not cost more statements than the site's on /api/routes");
  }

  @Test
  void listAllRoutes_costDoesNotScaleWithRowCount() {
    seedRoutes(LARGE_PAGE);
    assertFlatQueryCount("GET /api/routes", asUser1(), "/api/routes");
  }

  @Test
  void listAllRoutesAnonymous_costDoesNotScaleWithRowCount() {
    seedRoutes(LARGE_PAGE);
    assertFlatQueryCount("GET /api/routes anonymous", anonymous(), "/api/routes");
  }

  /**
   * Every route of the list tracked at two of user1's services in automatic sync, so that each row
   * carries {@code gpsSyncStatuses} (docs/LEDGER_*.md API-120) — resolved for the page, never per
   * row.
   */
  private List<Route> seedSyncedRoutes(int count) {
    GpsServiceConnection hammerhead = sync.connect(user1, GpsServiceType.HAMMERHEAD, true);
    GpsServiceConnection garmin = sync.connect(user1, GpsServiceType.GARMIN, true);
    List<Route> routes = new ArrayList<>();
    for (int i = 0; i < count; i++) {
      Route route = dataService.createRoute(team1, user1, "Synced Route " + i, Visibility.PUBLIC);
      sync.attachGpx(route, user1);
      sync.recordManualUpload(domain.getId(), hammerhead, route, "hh-" + i);
      sync.recordManualUpload(domain.getId(), garmin, route, "gc-" + i);
      routes.add(route);
    }
    return routes;
  }

  @Test
  void listTeamRoutes_gpsSyncStatuses_costDoesNotScaleWithRowCount() {
    seedSyncedRoutes(LARGE_PAGE);

    // Not vacuous: every row carries both services.
    List<List<Object>> statuses =
        asUser1()
            .get()
            .when()
            .get("/api/teams/" + team1Slug + "/routes?size=" + SMALL_PAGE)
            .then()
            .statusCode(200)
            .extract()
            .path("routes.gpsSyncStatuses");
    assertEquals(SMALL_PAGE, statuses.size());
    statuses.forEach(s -> assertEquals(2, s.size()));

    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/routes (gps sync statuses)",
        asUser1(),
        "/api/teams/" + team1Slug + "/routes");
  }

  @Test
  void listAllRoutes_gpsSyncStatuses_costDoesNotScaleWithRowCount() {
    seedSyncedRoutes(LARGE_PAGE);
    assertFlatQueryCount("GET /api/routes (gps sync statuses)", asUser1(), "/api/routes");
  }

  @Test
  void bulk_gpsSyncStatuses_costDoesNotScaleWithRouteCount() {
    List<String> slugs = seedSyncedRoutes(SMALL_PAGE).stream().map(Route::getSlug).toList();
    QueryStats.Counters one = measureBulk("GET routes/bulk [1 route, synced]", slugs.subList(0, 1));
    QueryStats.Counters three = measureBulk("GET routes/bulk [3 routes, synced]", slugs);
    assertTrue(
        three.statements() - one.statements() < 2,
        "the sync statuses of the bulk must be read per batch, not per route: "
            + one.statements()
            + " statements for 1 route, "
            + three.statements()
            + " for 3");
  }

  /** Routes each holding a stored surface document, so the bulk has something to read per row. */
  private List<String> seedRoutesWithSurfaces(int count) {
    List<String> slugs = new ArrayList<>();
    for (int i = 0; i < count; i++) {
      Route route = dataService.createRoute(team1, user1, "Surface Route " + i, Visibility.PUBLIC);
      slugs.add(route.getSlug());
      Long trackId = route.getTracks().getFirst().getId();
      TrackSurfaceDocument doc =
          new TrackSurfaceDocument(
              1,
              "ok",
              null,
              null,
              Instant.now(),
              "bicycle",
              10000.0,
              List.of(new SurfaceRange(0, 10000.0, "paved")),
              List.of());
      QuarkusTransaction.requiringNew().run(() -> trackRepository.updateSurfaces(trackId, doc));
    }
    return slugs;
  }

  private QueryStats.Counters measureBulk(String label, List<String> slugs) {
    return queryStats.measureAll(
        label,
        () ->
            asUser1()
                .get()
                .queryParam("slug", slugs)
                .queryParam("geometry", true)
                .when()
                .get("/api/teams/" + team1Slug + "/routes/bulk")
                .then()
                .statusCode(200));
  }

  @Test
  void bulkWithSurfaces_costDoesNotScaleWithRouteCount() {
    List<String> slugs = seedRoutesWithSurfaces(SMALL_PAGE);
    QueryStats.Counters one =
        measureBulk("GET routes/bulk [1 route, surfaces]", slugs.subList(0, 1));
    QueryStats.Counters three = measureBulk("GET routes/bulk [3 routes, surfaces]", slugs);
    // A bound rather than an equality, like the other budgets: a read per route would cost +2
    assertTrue(
        three.statements() - one.statements() < 2,
        "the surfaces of the bulk must be read per page, not per route: "
            + one.statements()
            + " statements for 1 route, "
            + three.statements()
            + " for 3");
  }

  /**
   * Variants whose parent is not on the page (it is the oldest, the listing is newest first), so
   * each row carries {@code derivedFrom} (docs/LEDGER_*.md API-246) — resolved for the page, in one
   * query, never per row.
   */
  private List<Route> seedVariants(int count) {
    Route parent = dataService.createRoute(team1, user1, "Budget Parent", Visibility.PUBLIC);
    List<Route> variants = new ArrayList<>();
    for (int i = 0; i < count; i++) {
      Route variant = dataService.createRoute(team1, user1, "Variant " + i, Visibility.PUBLIC);
      dataService.setRouteLineage(variant, parent.getId(), 100f);
      variants.add(variant);
    }
    return variants;
  }

  @Test
  void listTeamRoutes_variants_costDoesNotScaleWithRowCount() {
    seedVariants(LARGE_PAGE);

    // Not vacuous: every row of the small page is a variant with its parent
    List<Object> derived =
        asUser1()
            .get()
            .when()
            .get("/api/teams/" + team1Slug + "/routes?size=" + SMALL_PAGE)
            .then()
            .statusCode(200)
            .extract()
            .path("routes.derivedFrom");
    assertEquals(SMALL_PAGE, derived.size());
    derived.forEach(d -> assertTrue(d != null));

    assertFlatQueryCount(
        "GET /api/teams/{teamSlug}/routes (variants)",
        asUser1(),
        "/api/teams/" + team1Slug + "/routes");
  }

  @Test
  void listAllRoutes_variants_costDoesNotScaleWithRowCount() {
    seedVariants(LARGE_PAGE);
    assertFlatQueryCount("GET /api/routes (variants)", asUser1(), "/api/routes");
    assertFlatQueryCount("GET /api/routes anonymous (variants)", anonymous(), "/api/routes");
  }

  @Test
  void bulk_variants_costDoesNotScaleWithRouteCount() {
    List<String> slugs = seedVariants(SMALL_PAGE).stream().map(Route::getSlug).toList();
    QueryStats.Counters one = measureBulk("GET routes/bulk [1 variant]", slugs.subList(0, 1));
    QueryStats.Counters three = measureBulk("GET routes/bulk [3 variants]", slugs);
    assertTrue(
        three.statements() - one.statements() < 2,
        "the parents of the bulk must be read per batch, not per route: "
            + one.statements()
            + " statements for 1 route, "
            + three.statements()
            + " for 3");
  }
}

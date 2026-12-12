package fr.pedalons.api.admin;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import fr.pedalons.infrastructure.routedetails.FakeRouteGeneratorGateway;
import fr.pedalons.repository.route.RouteGeneratorCatalogRepository;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob;
import fr.pedalons.util.NetworkEdgesSeeder;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.util.LinkedHashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code POST /api/admin/route-generator/overlays/refresh} (docs/LEDGER_*.md API-198, lot 3b plan
 * §6.5): platform admin only; a dry run answers 200 with the table of what would be done, a real
 * run 202 and works in the background. The same for {@code …/catalog/refresh} (docs/LEDGER_*.md
 * API-207, lot 7).
 */
@QuarkusTest
class AdminRouteGeneratorResourceTest extends AbstractResourceTest {

  private static final String URL = "/api/admin/route-generator/overlays/refresh";

  @Inject NetworkEdgesSeeder seeder;
  @Inject RouteGeneratorCatalogJob catalogJob;
  @Inject RouteGeneratorCatalogRepository catalogRepository;

  private User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    FakeRouteGeneratorGateway.reset();
    catalogJob.setEnabledForTest(null);
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
    seeder.seedGrid(team1, user1, 2);
  }

  @AfterEach
  void restore() throws InterruptedException {
    waitForTheCatalogPass();
    catalogJob.setEnabledForTest(null);
    FakeRouteGeneratorGateway.reset();
  }

  private ValidatableResponse refresh(String token, boolean dryRun, boolean force, String teamId) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("dryRun", dryRun);
    body.put("force", force);
    if (teamId != null) {
      body.put("teamId", teamId);
    }
    var spec = given().contentType(ContentType.JSON).body(body);
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().post(URL).then();
  }

  private String adminToken() {
    return jwtService.generateAccessToken(platformAdmin);
  }

  @Test
  void onlyAPlatformAdminMayAsk() {
    refresh(null, true, false, null).statusCode(401);
    refresh(getAccessToken(USER1), true, false, null).statusCode(403);
    assertEquals(0, FakeRouteGeneratorGateway.CALLS.size());
  }

  @Test
  void aDryRunListsWhatWouldBeDoneAndSendsNothing() {
    refresh(adminToken(), true, false, null)
        .statusCode(200)
        .body("started", equalTo(true))
        .body("graphId", equalTo("graph-test"))
        .body("items.teamId", hasItem(TsidUtils.toString(team1.getId())))
        .body("items.find { it.teamSlug == '" + team1Slug + "' }.action", equalTo("DEPOSIT"))
        .body("items.find { it.teamSlug == '" + team1Slug + "' }.reason", equalTo("ABSENT"))
        .body("items.find { it.teamSlug == '" + team1Slug + "' }.state", equalTo("absent"));
    assertEquals(0, FakeRouteGeneratorGateway.calls("PUT", "/v1/generator/overlay"));
  }

  @Test
  void aRealRunAnswers202AndDepositsInTheBackground() throws Exception {
    refresh(adminToken(), false, false, TsidUtils.toString(team1.getId()))
        .statusCode(202)
        .body("started", equalTo(true))
        .body("graphId", nullValue());
    String ref = TsidUtils.toString(team1.getId());
    long deadline = System.currentTimeMillis() + 20_000;
    while (FakeRouteGeneratorGateway.overlayOf(ref) == null
        && System.currentTimeMillis() < deadline) {
      Thread.sleep(100);
    }
    assertNotNull(FakeRouteGeneratorGateway.overlayOf(ref));
  }

  @Test
  void aDryRunWithForceShowsTheDepositAgain() {
    FakeRouteGeneratorGateway.markReady(TsidUtils.toString(team1.getId()), "whatever");
    refresh(adminToken(), true, true, TsidUtils.toString(team1.getId()))
        .statusCode(200)
        .body("items[0].reason", equalTo("FORCED"));
  }

  @Test
  void anEngineThatIsOffStartsNothing() {
    FakeRouteGeneratorGateway.generatorEnabled = false;
    refresh(adminToken(), true, false, null).statusCode(200).body("started", equalTo(false));
  }

  @Test
  void aRealRunOnAnEngineThatIsOffStartsNothing() {
    FakeRouteGeneratorGateway.generatorEnabled = false;
    refresh(adminToken(), false, false, null).statusCode(202).body("started", equalTo(false));
    assertEquals(0, FakeRouteGeneratorGateway.calls("PUT", "/v1/generator/overlay"));
  }

  // ---------------------------------------------------------------- the catalog (API-207, lot 7)

  private static final String CATALOG_URL = "/api/admin/route-generator/catalog/refresh";

  private ValidatableResponse refreshCatalog(String token, boolean dryRun, String teamId) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("dryRun", dryRun);
    if (teamId != null) {
      body.put("teamId", teamId);
    }
    var spec = given().contentType(ContentType.JSON).body(body);
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().post(CATALOG_URL).then();
  }

  private void waitForTheCatalogPass() throws InterruptedException {
    long deadline = System.currentTimeMillis() + 20_000;
    while (catalogJob.running() && System.currentTimeMillis() < deadline) {
      Thread.sleep(50);
    }
  }

  private void locateTeam1() {
    seeder.sql(
        "update teams set geometry = ST_SetSRID(ST_MakePoint(-1.5, 47.2), 4326) where id = ?1",
        team1.getId());
  }

  @Test
  void onlyAPlatformAdminMayRefreshTheCatalog() {
    refreshCatalog(null, true, null).statusCode(401);
    refreshCatalog(getAccessToken(USER1), true, null).statusCode(403);
    refreshCatalog(getAccessToken(USER1), false, null).statusCode(403);
    assertEquals(0, FakeRouteGeneratorGateway.CALLS.size());
  }

  @Test
  void aCatalogDryRunListsTheTeamsAndTheirCells() {
    locateTeam1();
    refreshCatalog(adminToken(), true, null)
        .statusCode(200)
        .body("started", equalTo(true))
        .body("graphId", equalTo("graph-test"))
        .body("items.find { it.teamSlug == '" + team1Slug + "' }.outcome", equalTo("PLANNED"))
        .body("items.find { it.teamSlug == '" + team1Slug + "' }.cells", equalTo(24))
        .body(
            "items.find { it.teamSlug == '" + team1Slug + "' }.types",
            equalTo(java.util.List.of("ROAD")))
        .body("items.find { it.teamSlug == '" + team2Slug + "' }.outcome", equalTo("NO_START"));
    assertEquals(0, FakeRouteGeneratorGateway.calls("POST", "/v1/generator/routes"));
  }

  @Test
  void aRealCatalogRunAnswers202AndPreparesInTheBackground() throws Exception {
    locateTeam1();
    FakeRouteGeneratorGateway.markReady(TsidUtils.toString(team1.getId()), "digest");
    refreshCatalog(adminToken(), false, TsidUtils.toString(team1.getId()))
        .statusCode(202)
        .body("started", equalTo(true))
        .body("graphId", nullValue());
    long deadline = System.currentTimeMillis() + 20_000;
    long rows = 0;
    while (rows < 24 && System.currentTimeMillis() < deadline) {
      Thread.sleep(100);
      rows = QuarkusTransaction.requiringNew().call(() -> catalogRepository.count(team1.getId()));
    }
    assertEquals(24, rows);
  }

  @Test
  void aCatalogSwitchedOffStartsNothing() {
    catalogJob.setEnabledForTest(false);
    refreshCatalog(adminToken(), true, null).statusCode(200).body("started", equalTo(false));
    refreshCatalog(adminToken(), false, null).statusCode(202).body("started", equalTo(false));
    assertEquals(0, FakeRouteGeneratorGateway.calls("POST", "/v1/generator/routes"));
  }
}

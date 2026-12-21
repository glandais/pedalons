package fr.pedalons.service.route.network;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.team.Team;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.infrastructure.routedetails.FakeRouteDetailsClient;
import fr.pedalons.infrastructure.routedetails.FakeRouteGeneratorGateway;
import fr.pedalons.infrastructure.routedetails.FakeRouteGeneratorGateway.Problem;
import fr.pedalons.repository.team.TeamRepository;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Item;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Options;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Outcome;
import fr.pedalons.service.route.network.RouteGeneratorCatalogJob.Report;
import fr.pedalons.util.NetworkEdgesSeeder;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * The route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7): which cells a team gets,
 * which of the seeds' routes is kept, what each answer of the engine does to the stored rows, the
 * budget and the purge. The engine is faked at the HTTP message ({@link FakeRouteGeneratorGateway});
 * the clock is the {@code now} of the pass. Synthetic coordinates only.
 */
@QuarkusTest
class RouteGeneratorCatalogJobTest extends AbstractResourceTest {

  private static final ObjectMapper JSON = new ObjectMapper();
  private static final double LAT = 47.2;
  private static final double LON = -1.5;

  /** 8 bearings x 3 bands, ROAD only. */
  private static final int ROAD_CELLS = 24;

  @Inject RouteGeneratorCatalogJob job;
  @Inject TeamRepository teamRepository;
  @Inject NetworkEdgesSeeder seeder;
  @Inject EntityManager em;

  private final List<Duration> slept = new ArrayList<>();
  private String ref1;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    FakeRouteGeneratorGateway.reset();
    FakeRouteDetailsClient.reset();
    slept.clear();
    job.setSleeperForTest(slept::add);
    job.setPassBudgetForTest(null);
    setTeamLocation(team1, LAT, LON);
    ref1 = TsidUtils.toString(team1.getId());
    FakeRouteGeneratorGateway.markReady(ref1, "digest");
  }

  @AfterEach
  void restore() {
    job.setSleeperForTest(null);
    job.setPassBudgetForTest(null);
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

  private Report pass() {
    return pass(Instant.now().truncatedTo(ChronoUnit.MILLIS));
  }

  private Report pass(Instant now) {
    return job.runOnce(now, Options.nightly());
  }

  private static Item itemOf(Report report, long teamId) {
    return report.items().stream().filter(i -> i.teamId() == teamId).findFirst().orElse(null);
  }

  private static long generations() {
    return FakeRouteGeneratorGateway.calls("POST", "/v1/generator/routes");
  }

  /** A stored row, as the tests compare them. */
  private record Row(
      String type, int km, String bearing, long seed, double teamShare, String polyline) {}

  private List<Row> rows(Team team) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          @SuppressWarnings("unchecked")
          List<Object[]> raw =
              em.createNativeQuery(
                      "select ride_type, distance_km, bearing, seed, team_share, polyline"
                          + " from route_generator_catalog where team_id = ?1"
                          + " order by ride_type, distance_km, bearing")
                  .setParameter(1, team.getId())
                  .getResultList();
          List<Row> out = new ArrayList<>();
          for (Object[] r : raw) {
            out.add(
                new Row(
                    (String) r[0],
                    ((Number) r[1]).intValue(),
                    (String) r[2],
                    ((Number) r[3]).longValue(),
                    ((Number) r[4]).doubleValue(),
                    (String) r[5]));
          }
          return out;
        });
  }

  private void markGravel(int routes) {
    seeder.seedGrid(team1, user1, 2); // four routes
    seeder.sql(
        "update team_entities set surface_type = 'GRAVEL' where id in (select id from"
            + " team_entities where team_id = ?1 and entity_type = 2 order by id limit "
            + routes
            + ")",
        team1.getId());
  }

  // ---------------------------------------------------------------- what is generated and kept

  @Test
  void eachCellKeepsTheSaneRouteWithTheSmallestTeamShareOfThreeSeeds() {
    FakeRouteGeneratorGateway.teamShareOfSeed = seed -> seed == 1 ? 0.3 : 0.8;

    Report report = pass();

    assertTrue(report.ran());
    Item item = itemOf(report, team1.getId());
    assertEquals(Outcome.PREPARED, item.outcome());
    assertEquals(List.of(RouteGeneratorType.ROAD), item.types());
    assertEquals(ROAD_CELLS, item.cells());
    assertEquals(ROAD_CELLS, item.written());
    assertEquals(ROAD_CELLS * 3, generations());
    List<Row> rows = rows(team1);
    assertEquals(ROAD_CELLS, rows.size());
    for (Row row : rows) {
      assertEquals(1, row.seed());
      assertEquals(0.3, row.teamShare(), 1e-9);
      assertEquals("ROAD", row.type());
    }
    Set<Integer> bands = new HashSet<>();
    Set<String> bearings = new HashSet<>();
    rows.forEach(r -> {
      bands.add(r.km());
      bearings.add(r.bearing());
    });
    assertEquals(Set.of(50, 80, 110), bands);
    assertEquals(8, bearings.size());
  }

  @Test
  void theEngineIsAskedForLoopsAtTheDefaultCursorFromTheTeamsStart() {
    pass();
    JsonNode body = FakeRouteGeneratorGateway.lastGenerate().body();
    assertEquals(0.25, body.get("cursor").asDouble(), 1e-9);
    assertEquals("road", body.get("ride_type").asString());
    assertTrue(body.path("end").isMissingNode() || body.get("end").isNull());
    assertTrue(body.has("bearing"));
    assertEquals(LAT, body.get("start").get("lat").asDouble(), 1e-6);
    assertTrue(body.path("offroad_target").isMissingNode());
    assertEquals(ref1, FakeRouteGeneratorGateway.lastGenerate().headers().get("Ord-Team"));
  }

  @Test
  void theDefaultStartPlaceWinsOverTheLocation() {
    var place = dataService.createPlaceAt(team1, user1, "Départ", LAT + 0.1, LON + 0.1);
    seeder.sql(
        "update teams set default_start_place_id = ?1 where id = ?2", place.getId(), team1.getId());
    pass();
    JsonNode body = FakeRouteGeneratorGateway.lastGenerate().body();
    assertEquals(LAT + 0.1, body.get("start").get("lat").asDouble(), 1e-6);
    assertEquals(LON + 0.1, body.get("start").get("lon").asDouble(), 1e-6);
  }

  @Test
  void aRouteThatFailsTheSanityCheckIsNeverKept() {
    // seed 0 would win, but its routes are broken
    FakeRouteGeneratorGateway.teamShareOfSeed = seed -> seed == 0 ? 0.2 : seed == 1 ? 0.6 : 0.7;
    FakeRouteGeneratorGateway.tamper =
        route -> {
          if (Math.abs(route.get("team_share").asDouble() - 0.2) < 1e-9) {
            route.put("distance_m", 1.0);
          }
        };
    pass();
    List<Row> rows = rows(team1);
    assertEquals(ROAD_CELLS, rows.size());
    rows.forEach(r -> assertEquals(1, r.seed()));
  }

  @Test
  void aCellWithoutAnySaneRouteIsEmptied() {
    pass();
    assertEquals(ROAD_CELLS, rows(team1).size());
    FakeRouteGeneratorGateway.tamper = route -> route.put("distance_m", 1.0);
    Item item = itemOf(pass(), team1.getId());
    assertEquals(ROAD_CELLS, item.emptied());
    assertEquals(0, rows(team1).size());
  }

  @Test
  void aFailedGenerationOfOneSeedLeavesTheOthers() {
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(
        new Problem(422, "generation_failed", "no_route", null, null));
    pass();
    assertEquals(ROAD_CELLS, rows(team1).size());
  }

  // ---------------------------------------------------------------- the cells of a team

  @Test
  void gravelIsPreparedForATeamWithThreeGravelRoutes() {
    markGravel(3);
    Item item = itemOf(pass(), team1.getId());
    assertEquals(List.of(RouteGeneratorType.ROAD, RouteGeneratorType.GRAVEL), item.types());
    assertEquals(2 * ROAD_CELLS, rows(team1).size());
    JsonNode last = FakeRouteGeneratorGateway.lastGenerate().body();
    assertEquals("gravel", last.get("ride_type").asString());
    assertEquals(0.47, last.get("offroad_target").asDouble(), 1e-9);
  }

  @Test
  void notForATeamWithTwo_andItsGravelRowsGoWhenItStops() {
    markGravel(3);
    pass();
    assertEquals(2 * ROAD_CELLS, rows(team1).size());
    seeder.sql(
        "update team_entities set surface_type = 'ROAD' where id = (select max(id) from"
            + " team_entities where team_id = ?1 and surface_type = 'GRAVEL')",
        team1.getId());
    Item item = itemOf(pass(), team1.getId());
    assertEquals(List.of(RouteGeneratorType.ROAD), item.types());
    assertEquals(ROAD_CELLS, rows(team1).size());
    rows(team1).forEach(r -> assertEquals("ROAD", r.type()));
  }

  @Test
  void aTeamWithoutStartIsSkipped() {
    // team2 has neither a location nor a default start place
    Report report = pass();
    assertEquals(Outcome.NO_START, itemOf(report, team2.getId()).outcome());
    String ref2 = TsidUtils.toString(team2.getId());
    assertEquals(0, FakeRouteGeneratorGateway.callsOfTeam(ref2));
  }

  // ---------------------------------------------------------------- replacing, purging

  @Test
  void aSecondPassReplacesTheRows() {
    pass();
    FakeRouteGeneratorGateway.teamShareOfSeed = seed -> seed == 2 ? 0.1 : 0.9;
    pass();
    List<Row> rows = rows(team1);
    assertEquals(ROAD_CELLS, rows.size());
    rows.forEach(r -> assertEquals(2, r.seed()));
  }

  @Test
  void theSamePassRunAgainWritesTheSameRows() {
    pass();
    List<Row> first = rows(team1);
    pass();
    assertEquals(first, rows(team1));
  }

  @Test
  void theRowsOfATeamNoLongerServedAreDeleted() {
    pass();
    assertEquals(ROAD_CELLS, rows(team1).size());
    seeder.sql("update teams set deleted = true where id = ?1", team1.getId());
    pass();
    assertEquals(0, rows(team1).size());
  }

  @Test
  void theRowsOfATeamThatSwitchedRoutesOffAreDeleted() {
    pass();
    assertEquals(ROAD_CELLS, rows(team1).size());
    seeder.sql("update teams set enable_routes = false where id = ?1", team1.getId());
    pass();
    assertEquals(0, rows(team1).size());
  }

  @Test
  void rowsOlderThanThreeDaysArePurged() {
    Instant fourDaysAgo = Instant.now().minus(Duration.ofDays(4)).truncatedTo(ChronoUnit.MILLIS);
    pass(fourDaysAgo);
    assertEquals(ROAD_CELLS, rows(team1).size());
    // a pass that cannot touch team1 (the engine holds no overlay of it) still purges
    FakeRouteGeneratorGateway.OVERLAYS.clear();
    pass();
    assertEquals(0, rows(team1).size());
  }

  // ---------------------------------------------------------------- the engine's answers

  @Test
  void aTeamWithoutOverlayKeepsItsRows() {
    pass();
    long before = generations();
    FakeRouteGeneratorGateway.OVERLAYS.clear();
    Item item = itemOf(pass(), team1.getId());
    assertEquals(Outcome.OVERLAY_REQUIRED, item.outcome());
    assertEquals(before + 1, generations());
    assertEquals(ROAD_CELLS, rows(team1).size());
  }

  @Test
  void anOverloadedEngineIsAskedOnceMoreAfterRetryAfter() {
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(new Problem(503, "overloaded", null, null, 4));
    pass();
    assertEquals(List.of(Duration.ofSeconds(4)), slept);
    assertEquals(ROAD_CELLS * 3 + 1, generations());
    assertEquals(ROAD_CELLS, rows(team1).size());
  }

  @Test
  void anEngineStillOverloadedLeavesTheCellAsItWas_andTheWaitIsCapped() {
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(new Problem(503, "overloaded", null, null, 90));
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(new Problem(503, "overloaded", null, null, 90));
    Item item = itemOf(pass(), team1.getId());
    assertEquals(List.of(Duration.ofSeconds(30)), slept);
    assertEquals(ROAD_CELLS - 1, item.written());
    assertEquals(1, item.kept());
    assertEquals(ROAD_CELLS - 1, rows(team1).size());
  }

  @Test
  void aTimeoutLeavesTheCellAsItWas() {
    pass();
    FakeRouteGeneratorGateway.teamShareOfSeed = seed -> 0.5;
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(new Problem(504, "timeout", null, null, null));
    Item item = itemOf(pass(), team1.getId());
    assertEquals(1, item.kept());
    List<Row> rows = rows(team1);
    assertEquals(ROAD_CELLS, rows.size());
    assertEquals(1, rows.stream().filter(r -> Math.abs(r.teamShare() - 0.8) < 1e-9).count());
  }

  @Test
  void anEngineWithoutItsDataEndsThePass() {
    FakeRouteGeneratorGateway.GENERATE_PROBLEMS.add(
        new Problem(503, "data_unavailable", null, null, null));
    Item item = itemOf(pass(), team1.getId());
    assertEquals(Outcome.CUT, item.outcome());
    assertEquals(1, generations());
    assertEquals(0, rows(team1).size());
  }

  @Test
  void pastTheBudgetThePassStops_andTheRowsStay() {
    pass();
    long before = generations();
    job.setPassBudgetForTest(Duration.ZERO);
    Item item = itemOf(pass(), team1.getId());
    assertEquals(Outcome.CUT, item.outcome());
    assertEquals(before, generations());
    assertEquals(ROAD_CELLS, rows(team1).size());
  }

  @Test
  void aPassCutByItsBudgetLeavesTheNextOneToServeTheTeamsLeftOut() {
    // docs/LEDGER_*.md API-312: team2 comes after team1 by id, so a first pass cut in team1 never
    // reaches it
    assertTrue(team1.getId() < team2.getId());
    setTeamLocation(team2, LAT + 1, LON + 1);
    FakeRouteGeneratorGateway.markReady(TsidUtils.toString(team2.getId()), "digest");
    // a fake clock: one second per engine call, a budget of 30 calls (ten cells of three seeds)
    job.setNanoTimeForTest(() -> generations() * 1_000_000_000L);
    job.setPassBudgetForTest(Duration.ofSeconds(30));
    Instant night = Instant.now().truncatedTo(ChronoUnit.MILLIS);
    try {
      Report first = pass(night);
      assertEquals(Outcome.CUT, itemOf(first, team1.getId()).outcome());
      assertEquals(10, rows(team1).size());
      assertEquals(0, rows(team2).size());

      // the team never served before the one already served
      Report second = pass(night.plus(1, ChronoUnit.HOURS));
      assertEquals(10, itemOf(second, team2.getId()).written());
      assertEquals(0, itemOf(second, team1.getId()).written());
      assertEquals(10, rows(team2).size());

      // both served: the one with the oldest cells first, whatever the ids
      Report third = pass(night.plus(2, ChronoUnit.HOURS));
      assertEquals(10, itemOf(third, team1.getId()).written());
      assertEquals(0, itemOf(third, team2.getId()).written());
      Report fourth = pass(night.plus(3, ChronoUnit.HOURS));
      assertEquals(10, itemOf(fourth, team2.getId()).written());
      assertEquals(0, itemOf(fourth, team1.getId()).written());
    } finally {
      job.setNanoTimeForTest(null);
    }
  }

  // ---------------------------------------------------------------- not started, dry run

  @Test
  void aDryRunListsTheCellsWithoutCallingTheEngine() {
    Report report = job.runOnce(Instant.now(), new Options(team1.getId(), true));
    assertTrue(report.ran());
    assertEquals(1, report.items().size());
    Item item = report.items().getFirst();
    assertEquals(Outcome.PLANNED, item.outcome());
    assertEquals(ROAD_CELLS, item.cells());
    assertEquals(0, generations());
    assertEquals(0, rows(team1).size());
  }

  @Test
  void anEngineThatDoesNotServeTheGeneratorStartsNothing() {
    FakeRouteGeneratorGateway.generatorEnabled = false;
    Report report = pass();
    assertFalse(report.ran());
    assertNull(report.graphId());
    assertEquals(0, FakeRouteGeneratorGateway.CALLS.size());
  }

  @Test
  void theReportCarriesNeitherTheKeyNorAPolyline() {
    Report report = pass();
    assertNotNull(report.graphId());
    String text = report.toString();
    assertFalse(text.contains(FakeRouteGeneratorGateway.TEST_KEY));
    assertFalse(text.contains(rows(team1).getFirst().polyline()));
  }
}

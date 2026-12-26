package fr.pedalons.repository.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.api.routes.MvtDecoder;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.geom.TileUtils;
import fr.pedalons.repository.common.TeamEntityRepository.QueryShape;
import fr.pedalons.repository.query.PedalonsQuery;
import fr.pedalons.util.TestDataService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.TestProfile;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.persistence.Query;
import jakarta.persistence.TypedQuery;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

/**
 * Measures the route heat tile before and after the weight was rewritten (docs/LEDGER_*.md
 * API-216): the former per-route expression ({@link LegacyRouteRideCount}) against the weights
 * joined once ({@link RouteRideCount}), both as the real HQL, on a schema built by Flyway and
 * synthetic data at the volumes of docs/research/2026-12-16-mesure-tuile-chaleur.md.
 *
 * <p><strong>Not a test of the suite</strong>: its name keeps it out of Surefire's default
 * includes. Run it alone, from {@code backend/}: {@code mvn test -Dtest=HeatTileBench}. It prints
 * its tables and writes them to {@code target/heat-tile-bench.md}; the figures of
 * docs/research/2026-12-20-mesure-tuile-chaleur-reecriture.md come from it.
 *
 * <p>Before any timing, at every volume, both tiles are decoded and must carry the same {@code
 * rides} for the same routes, and both forms must agree route by route outside any tile.
 *
 * <p>{@code -Dheatbench.plans=true} measures something else instead: the <em>ordinary</em> tile and
 * the bounds under PostgreSQL's three {@code plan_cache_mode} (docs/LEDGER_*.md API-309), into
 * {@code target/route-tile-plan-bench.md}. See {@link #plans(User)}.
 */
@QuarkusTest
@TestProfile(HeatTileBenchProfile.class)
class HeatTileBench extends AbstractBaseTest {

  /** Where every synthetic loop starts and ends: the worst case, every tile holding it holds all. */
  private static final double START_LAT = 47.2;

  private static final double START_LON = -1.55;
  private static final int[] ZOOMS = {6, 7, 8, 11};
  private static final int SWEEP_ZOOM = 8;
  private static final int RUNS = 6;
  private static final int WARM_UP = 8;
  private static final int STAGES_PER_TRIP = 4;

  /** Id ranges of the synthetic rows, far below any TSID. */
  private static final long ROUTES = 1_000_000_000L;

  private static final long OTHER_ROUTES = 2_000_000_000L;
  private static final long TRACKS = 3_000_000_000L;
  private static final long OTHER_TRACKS = 4_000_000_000L;
  private static final long RIDES = 5_000_000_000L;
  private static final long GROUPS = 6_000_000_000L;
  private static final long TRIPS = 7_000_000_000L;
  private static final long STAGES = 8_000_000_000L;

  /** The volumes of one data set; {@code trips} is the hypothesis the sweep varies. */
  private record Volumes(
      String name, int routes, int otherRoutes, int rides, int groups, int trips) {}

  private static final Volumes PROD = new Volumes("prod", 2_696, 3_382, 557, 1_700, 150);
  private static final Volumes TIMES_FIVE = new Volumes("×5", 13_480, 16_910, 2_785, 8_370, 300);

  private static final QueryShape LEGACY_HEAT_SHAPE =
      new QueryShape(
          "route_heat_mvt(gt.geometry, :z, :x, :y, te.slug, te.name, "
              + LegacyRouteRideCount.of("te")
              + ")",
          "GpxTrack gt join gt.route te",
          false);

  @Inject EntityManager em;
  @Inject TestDataService dataService;
  @Inject RouteRepository routeRepository;

  private final Instant now = Instant.now();
  private final StringBuilder report = new StringBuilder();

  private Domain domain;
  private User member;
  private Team team;
  private Team otherTeam;
  private Samples samples;

  /** One row of each kind, made by the application's own code, that the fill clones. */
  private record Samples(long route, long track, long ride, long group, long trip, long stage) {}

  @Test
  void measure() throws IOException {
    domain = dataService.getOrCreateDefaultDomain();
    User owner = dataService.createUser("bench-owner@example.com", "Bench Owner");
    member = dataService.createUser("bench-member@example.com", "Bench Member");
    team = dataService.createTeam(owner, "Bench", "bench", Visibility.PUBLIC);
    otherTeam = dataService.createTeam(owner, "Bench Other", "bench-other", Visibility.PUBLIC);
    dataService.addUserToTeam(member, team, TeamRole.MEMBER);
    samples = samples(owner);

    line("# Banc de la tuile de chaleur (`HeatTileBench`), " + now.truncatedTo(ChronoUnit.SECONDS));
    line("");
    line("- " + scalar("select version()"));
    line("- PostGIS " + scalar("select postgis_lib_version()"));
    line(
        "- shared_buffers "
            + scalar("show shared_buffers")
            + ", work_mem "
            + scalar("show work_mem"));
    String jit = System.getProperty("heatbench.jit");
    if (jit != null) {
      // Sighup-able: reaches the pooled connections too.
      sql("alter system set jit = " + ("off".equals(jit) ? "off" : "on"), Map.of());
      scalar("select pg_reload_conf()");
    }
    line("- jit " + scalar("show jit") + (jit == null ? " (réglage de l'image)" : " (forcé)"));
    line(
        "- par mesure, sur une connexion : "
            + RUNS
            + " exécutions dont la première écartée (« premières »), "
            + WARM_UP
            + " ignorées, puis "
            + RUNS
            + " (« établi ») ; médianes en ms");

    if (Boolean.getBoolean("heatbench.plans")) {
      plans(owner);
      finish("route-tile-plan-bench.md");
      return;
    }

    if (Boolean.getBoolean("heatbench.quick")) {
      quick();
      finish("heat-tile-bench.md");
      return;
    }

    // « prod », from the most trips down to none: the sweep, and the four zooms at 60.
    fill(PROD);
    Map<Integer, long[][]> sweep = new LinkedHashMap<>();
    List<String> prodRows = new ArrayList<>();
    for (int trips : new int[] {150, 60, 10, 0}) {
      keepTrips(trips);
      checkSameCounts(PROD.name() + ", " + trips + " voyages");
      if (trips == 60) {
        describe(PROD, trips);
        prodRows = zoomRows();
      }
      sweep.put(trips, measureTile(SWEEP_ZOOM));
    }
    line("");
    line("## « prod », 60 voyages");
    line("");
    zoomTable(prodRows);
    line("");
    line("## « prod », zoom " + SWEEP_ZOOM + ", selon le nombre de voyages");
    line("");
    line("| Voyages de l'équipe | 0 | 10 | 60 | 150 |");
    line("|---|---|---|---|---|");
    int[] order = {0, 10, 60, 150};
    line("| Ordinaire, premières exécutions | " + sweepCells(sweep, order, 0, 0) + " |");
    line("| Chaleur avant, premières exécutions | " + sweepCells(sweep, order, 1, 0) + " |");
    line("| Chaleur après, premières exécutions | " + sweepCells(sweep, order, 2, 0) + " |");
    line("| Ordinaire, régime établi | " + sweepCells(sweep, order, 0, 1) + " |");
    line("| Chaleur avant, régime établi | " + sweepCells(sweep, order, 1, 1) + " |");
    line("| Chaleur après, régime établi | " + sweepCells(sweep, order, 2, 1) + " |");

    // « ×5 »: five times everything, trips included.
    wipe();
    fill(TIMES_FIVE);
    checkSameCounts(TIMES_FIVE.name());
    describe(TIMES_FIVE, TIMES_FIVE.trips());
    List<String> timesFiveRows = zoomRows();
    line("");
    line("## « ×5 », " + TIMES_FIVE.trips() + " voyages");
    line("");
    zoomTable(timesFiveRows);

    finish("heat-tile-bench.md");
  }

  /**
   * {@code -Dheatbench.quick=true}: « prod » at 60 trips and zoom 8 only, to look at one figure
   * without waiting for the whole bench. With {@code -Dheatbench.explain=true}, in either mode, the
   * settled plan of each form goes to the PostgreSQL log ({@code docker logs} of the tests' postgres
   * container, while it lives). {@code -Dheatbench.jit=off} turns PostgreSQL's JIT off.
   */
  private void quick() {
    fill(PROD);
    keepTrips(60);
    checkSameCounts(PROD.name() + ", 60 voyages");
    describe(PROD, 60);
    line("");
    line(ZOOM_HEADER);
    line("|---|---|---|---|---|---|---|");
    line("| " + SWEEP_ZOOM + " | " + cells(measureTile(SWEEP_ZOOM)) + " |");
  }

  private void finish(String file) throws IOException {
    Path out = Path.of("target", file);
    Files.writeString(out, report);
    System.out.println("\n" + report + "\nWritten to " + out.toAbsolutePath());
  }

  // ==================== Measuring ====================

  private List<String> zoomRows() {
    List<String> rows = new ArrayList<>();
    for (int z : ZOOMS) {
      rows.add("| " + z + " | " + cells(measureTile(z)) + " |");
    }
    return rows;
  }

  private void zoomTable(List<String> rows) {
    line(ZOOM_HEADER);
    line("|---|---|---|---|---|---|---|");
    rows.forEach(this::line);
  }

  private static final String ZOOM_HEADER =
      "| Zoom | Ordinaire, premières | Avant, premières | Après, premières"
          + " | Ordinaire, établi | Avant, établi | Après, établi |";

  /** First executions of the three forms, then their settled regime. */
  private static String cells(long[][] ms) {
    return ms[0][0] + " | " + ms[1][0] + " | " + ms[2][0] + " | " + ms[0][1] + " | " + ms[1][1]
        + " | " + ms[2][1];
  }

  private static String sweepCells(
      Map<Integer, long[][]> sweep, int[] order, int form, int regime) {
    return Arrays.stream(order)
        .mapToObj(trips -> String.valueOf(sweep.get(trips)[form][regime]))
        .collect(Collectors.joining(" | "));
  }

  /**
   * The medians, in ms (first executions, settled regime), of the ordinary tile, the former heat
   * tile and the heat tile, at the tile of zoom {@code z} that holds the start of every loop —
   * after checking the two heat tiles carry the same weights.
   */
  private long[][] measureTile(int z) {
    int x = tileX(z);
    int y = tileY(z);
    Map<String, Long> legacy = MvtDecoder.ridesBySlug(inTransaction(() -> legacyHeatTile(z, x, y)));
    Map<String, Long> joined = MvtDecoder.ridesBySlug(inTransaction(() -> heatTile(z, x, y)));
    assertFalse(joined.isEmpty(), "empty heat tile at zoom " + z);
    assertEquals(new TreeMap<>(legacy), new TreeMap<>(joined), "heat tiles differ at zoom " + z);
    return new long[][] {
      medians("ordinary, zoom " + z, () -> routeRepository.mvtTile(query(), z, x, y)),
      medians("heat before, zoom " + z, () -> legacyHeatTile(z, x, y)),
      medians("heat after, zoom " + z, () -> heatTile(z, x, y))
    };
  }

  /**
   * Two medians, in ms, of {@code tile} run {@value #WARM_UP} + {@value #RUNS} + {@value #RUNS}
   * times in a row on one connection: the first executions (the first one left out, the protocol of
   * the note of 2026-12-16), then the settled regime. The two differ because the JDBC driver
   * prepares a statement on the server from its fifth execution on a connection, and PostgreSQL may
   * then move to a generic plan a few executions later — what a pooled connection of the backend
   * serves all day long.
   */
  private long[] medians(String what, Supplier<byte[]> tile) {
    return inTransaction(() -> {
      long first = median(tile, true);
      for (int i = 0; i < WARM_UP; i++) {
        tile.get();
      }
      long settled = median(tile, false);
      if (Boolean.getBoolean("heatbench.explain")) {
        em.createNativeQuery("load 'auto_explain'").executeUpdate();
        em.createNativeQuery("set local auto_explain.log_min_duration = 0").executeUpdate();
        em.createNativeQuery("set local auto_explain.log_analyze = on").executeUpdate();
        em.createNativeQuery("set local auto_explain.log_buffers = on").executeUpdate();
        em.createNativeQuery("select 'heatbench settled plan: " + what + "'").getSingleResult();
        tile.get();
        em.createNativeQuery("set local auto_explain.log_min_duration = -1").executeUpdate();
      }
      return new long[] {first, settled};
    });
  }

  private static long median(Supplier<byte[]> tile, boolean dropFirst) {
    long[] nanos = new long[RUNS];
    for (int i = 0; i < RUNS; i++) {
      long start = System.nanoTime();
      tile.get();
      nanos[i] = System.nanoTime() - start;
    }
    long[] kept = dropFirst ? Arrays.copyOfRange(nanos, 1, RUNS) : nanos;
    Arrays.sort(kept);
    return Math.round(kept[kept.length / 2] / 1_000_000.0);
  }

  /** As a plain member of the team reads its map: {@code RouteService.aggregateQuery}. */
  private RouteQuery query() {
    return RouteQuery.builder()
        .domainId(domain.getId())
        .userId(member.getId())
        .teamIds(Set.of(team.getId()))
        .includeDeleted(false)
        .platformAdmin(false)
        .build();
  }

  private byte[] heatTile(int z, int x, int y) {
    return routeRepository.heatTile(query(), z, x, y, now);
  }

  /** {@code RouteRepository.heatTile} as it was until 2026-12-20, statement for statement. */
  private byte[] legacyHeatTile(int z, int x, int y) {
    PedalonsQuery pedalonsQuery =
        routeRepository.getPedalonsQuery(query(), true, LEGACY_HEAT_SHAPE);
    pedalonsQuery
        .and(
            "st_intersects(gt.geometry, :tileEnvelope) = true",
            Map.of("tileEnvelope", TileUtils.tileEnvelope4326(z, x, y)))
        .and(LegacyRouteRideCount.of("te") + " > 0", LegacyRouteRideCount.params(now))
        .addParam("z", z)
        .addParam("x", x)
        .addParam("y", y);
    TypedQuery<byte[]> typedQuery = em.createQuery(pedalonsQuery.getStringQuery(), byte[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);
    List<byte[]> result = typedQuery.getResultList();
    byte[] tile = result.isEmpty() ? null : result.getFirst();
    return tile == null ? new byte[0] : tile;
  }

  private static int tileX(int z) {
    return tileX(z, START_LON);
  }

  private static int tileY(int z) {
    return tileY(z, START_LAT);
  }

  private static int tileX(int z, double lon) {
    return (int) Math.floor((lon + 180.0) / 360.0 * (1 << z));
  }

  private static int tileY(int z, double latitude) {
    double lat = Math.toRadians(latitude);
    return (int)
        Math.floor(
            (1.0 - Math.log(Math.tan(lat) + 1.0 / Math.cos(lat)) / Math.PI) / 2.0 * (1 << z));
  }

  // ==================== The ordinary tile under each plan ====================

  private static final int PLAN_ROUNDS = 3;
  private static final int PLAN_WARM_UP = 12;
  private static final int PLAN_RUNS = 10;

  /** {@code RouteRepository.MVT_SHAPE}. */
  private static final QueryShape ORDINARY_SHAPE =
      new QueryShape(
          "route_mvt(gt.geometry, :z, :x, :y, te.slug, te.name, te.team.slug, te.distance,"
              + " te.elevationGain)",
          "GpxTrack gt join gt.route te",
          false);

  /** {@code RouteRepository.BOUNDS_SHAPE}. */
  private static final QueryShape ORDINARY_BOUNDS_SHAPE =
      new QueryShape(
          "min(st_xmin(gt.geometry)), min(st_ymin(gt.geometry)), max(st_xmax(gt.geometry)),"
              + " max(st_ymax(gt.geometry))",
          "GpxTrack gt join gt.route te",
          false);

  /** What the backend gets today, heatTile()'s setting, and the worst case. */
  private enum PlanMode {
    AUTO("auto"),
    CUSTOM("force_custom_plan"),
    GENERIC("force_generic_plan");

    private final String setting;

    PlanMode(String setting) {
      this.setting = setting;
    }
  }

  /** A team of a data set; where its routes start is an SQL expression of {@code n}. */
  private record PlanTeam(int routes, String lon, String lat, Visibility visibility) {}

  private record PlanSet(String name, List<PlanTeam> teams, double lon, double lat) {}

  /** One of the two statements, for a caller; the salt keeps its server-side statement its own. */
  private interface PlanQuery {
    Object run(int salt);
  }

  /**
   * The ordinary tile and the bounds under the three modes, on the data sets of {@code
   * scripts/route-tile-plan-bench.sh}, but through the real HQL, Hibernate and the JDBC driver.
   * {@code -Dheatbench.plans.sets=realiste,concentre} restricts the sets.
   *
   * <p>The statements are this bench's copy of {@code mvtTile} and {@code bounds}: were the setting
   * ever added there, « auto » must go on measuring what it replaced. {@code auto} runs outside a
   * transaction, as those methods do; {@code force_custom_plan} counts the transaction it needs.
   */
  private void plans(User owner) {
    List<String> only =
        Arrays.asList(
            System.getProperty("heatbench.plans.sets", "realiste,concentre,disperse,concentre-x5")
                .split(","));
    line(
        "- plans : "
            + PLAN_ROUNDS
            + " tours entrelacés, "
            + PLAN_WARM_UP
            + " exécutions de chauffe puis "
            + PLAN_RUNS
            + " mesurées ; médianes en ms");
    int teamNumber = 0;
    for (PlanSet set : planSets()) {
      if (!only.contains(set.name())) {
        continue;
      }
      wipe();
      List<Team> teams = new ArrayList<>();
      for (PlanTeam planTeam : set.teams()) {
        teamNumber++;
        Team created =
            dataService.createTeam(
                owner,
                "Bench Plan " + teamNumber,
                "bench-plan-" + teamNumber,
                planTeam.visibility());
        dataService.addUserToTeam(member, created, TeamRole.MEMBER);
        teams.add(created);
      }
      fillPlanSet(set, teams);
      measurePlanSet(set, teams);
    }
  }

  private static List<PlanSet> planSets() {
    String lon = String.valueOf(START_LON);
    String lat = String.valueOf(START_LAT);
    String anywhereLon = "(-1.5 + 8 * " + draw("n", 0.7548776662) + ")";
    String anywhereLat = "(44 + 5 * " + draw("n", 0.5698402910) + ")";
    List<PlanTeam> realistic = new ArrayList<>();
    // Production's volumes of 2026-12-20; the towns and the private teams are a hypothesis.
    double[][] towns = {
      {2780, -1.55, 47.2}, {484, 2.35, 48.85}, {200, -1.68, 48.11}, {150, 4.84, 45.76},
      {110, 1.44, 43.60}, {80, -0.58, 44.84}, {60, 3.06, 50.63}, {50, 7.75, 48.57},
      {40, -1.55, 47.2}, {30, 5.72, 45.19}, {25, 0.69, 47.39}, {15, 3.88, 43.61},
      {10, -4.49, 48.39}, {6, 6.18, 48.69}
    };
    Set<Integer> privateTeams = Set.of(150, 60, 25);
    for (double[] town : towns) {
      realistic.add(
          new PlanTeam(
              (int) town[0],
              around(town[1], 0.04, 3, 0.7548776662),
              around(town[2], 0.03, 2, 0.5698402910),
              privateTeams.contains((int) town[0]) ? Visibility.TEAM : Visibility.PUBLIC));
    }
    return List.of(
        new PlanSet("realiste", realistic, START_LON, START_LAT),
        planSet("concentre", 1, lon, lat, START_LON, START_LAT),
        planSet("disperse", 1, anywhereLon, anywhereLat, 2.5, 46.5),
        planSet("concentre-x5", 5, lon, lat, START_LON, START_LAT));
  }

  private static PlanSet planSet(
      String name, int scale, String lon, String lat, double tileLon, double tileLat) {
    return new PlanSet(
        name,
        List.of(
            new PlanTeam(PROD.routes() * scale, lon, lat, Visibility.PUBLIC),
            new PlanTeam(PROD.otherRoutes() * scale, lon, lat, Visibility.PUBLIC),
            new PlanTeam(40, lon, lat, Visibility.PUBLIC)),
        tileLon,
        tileLat);
  }

  /** Four routes in five start by the team's town, the others anywhere in a wide box around it. */
  private static String around(double center, double near, double far, double step) {
    return "("
        + center
        + " + (case when "
        + ownDraw("n")
        + " < 0.8 then "
        + near
        + " else "
        + far
        + " end) * ("
        + draw("n", step)
        + " - 0.5))";
  }

  /** A draw in [0, 1) that depends on {@code n} only. */
  private static String draw(String n, double step) {
    return "((" + n + " * " + step + ") - floor(" + n + " * " + step + "))";
  }

  private void fillPlanSet(PlanSet set, List<Team> teams) {
    inTransaction(() -> {
      int before = 0;
      for (int i = 0; i < teams.size(); i++) {
        PlanTeam planTeam = set.teams().get(i);
        String route = ROUTES + " + " + before + " + n";
        clone(
            "team_entities",
            samples.route(),
            planTeam.routes(),
            Map.of(
                "id",
                route,
                "team_id",
                String.valueOf(teams.get(i).getId()),
                "slug",
                "'bench-p' || (" + before + " + n)",
                "name",
                "'Parcours ' || (" + before + " + n)",
                "visibility",
                "realiste".equals(set.name())
                    ? "case when "
                        + draw("n", 0.8191725134)
                        + " < 0.4 then 'TEAM'"
                        + " else 'PUBLIC' end"
                    : "'PUBLIC'"));
        clone(
            "gpx_tracks",
            samples.track(),
            planTeam.routes(),
            Map.of(
                "id",
                TRACKS + " + " + before + " + n",
                "route_id",
                route,
                "geometry",
                loop("(n + " + before + ")", planTeam.lon(), planTeam.lat())));
        before += planTeam.routes();
      }
      return null;
    });
    analyze();
  }

  private void measurePlanSet(PlanSet set, List<Team> teams) {
    line("");
    line("## Jeu « " + set.name() + " »");
    line("");
    line("| Requête | Appelant | Tuile | Parcours | `auto` | Valeurs | Générique | Écart |");
    line("|---|---|---|---|---|---|---|---|");
    Team big = teams.getFirst();
    // The team of forty routes: in « realiste », it lives in the big one's town.
    Team small = teams.get(set.teams().size() == 3 ? 2 : 8);
    Map<String, RouteQuery> callers = new LinkedHashMap<>();
    callers.put("équipe, membre", planQuery(member.getId(), Set.of(big.getId())));
    callers.put("toutes, membre", planQuery(member.getId(), null));
    callers.put("toutes, anonyme", planQuery(null, null));
    callers.put("petite équipe, membre", planQuery(member.getId(), Set.of(small.getId())));
    callers.forEach((caller, query) -> {
      for (int z : new int[] {6, 8, 11, 13}) {
        measurePlanTile(caller, query, "z" + z, z, tileX(z, set.lon()), tileY(z, set.lat()));
      }
      // Some 25 km east of the start, at the edge of the loops; then the open Atlantic.
      int edge = tileX(13, set.lon() + 0.33);
      measurePlanTile(caller, query, "bordure z13", 13, edge, tileY(13, set.lat()));
      measurePlanTile(caller, query, "vide z11", 11, tileX(11, -30), tileY(11, 45));
      if (query.userId() != null) {
        planRow("bounds", caller, "—", "—", salt -> Arrays.toString(ordinaryBounds(query, salt)));
      }
    });
  }

  private void measurePlanTile(String caller, RouteQuery query, String tile, int z, int x, int y) {
    Set<String> slugs = null;
    for (PlanMode mode : PlanMode.values()) {
      Set<String> own =
          MvtDecoder.routeSlugs(
              (byte[]) runUnder(mode, salt -> ordinaryTile(query, z, x, y, salt), nextSalt()));
      if (slugs != null) {
        assertEquals(slugs, own, caller + ", " + tile + ": the modes disagree");
      }
      slugs = own;
    }
    String count = String.valueOf(slugs == null ? 0 : slugs.size());
    planRow("mvtTile", caller, tile, count, salt -> ordinaryTile(query, z, x, y, salt));
  }

  private void planRow(String name, String caller, String tile, String count, PlanQuery query) {
    Map<PlanMode, List<Double>> times = new LinkedHashMap<>();
    for (PlanMode mode : PlanMode.values()) {
      times.put(mode, new ArrayList<>());
    }
    PlanMode[] modes = PlanMode.values();
    for (int round = 0; round < PLAN_ROUNDS; round++) {
      // Another mode opens each round: a drift of the machine weighs on the three alike.
      for (int i = 0; i < modes.length; i++) {
        PlanMode mode = modes[(round + i) % modes.length];
        int salt = nextSalt();
        for (int run = 0; run < PLAN_WARM_UP; run++) {
          runUnder(mode, query, salt);
        }
        for (int run = 0; run < PLAN_RUNS; run++) {
          long start = System.nanoTime();
          runUnder(mode, query, salt);
          times.get(mode).add((System.nanoTime() - start) / 1_000_000.0);
        }
      }
    }
    double auto = middle(times.get(PlanMode.AUTO));
    double custom = middle(times.get(PlanMode.CUSTOM));
    line(
        String.format(
            Locale.FRENCH,
            "| `%s` | %s | %s | %s | %.1f | %.1f | %.1f | %+.0f %% |",
            name,
            caller,
            tile,
            count,
            auto,
            custom,
            middle(times.get(PlanMode.GENERIC)),
            (auto / custom - 1) * 100));
  }

  private static double middle(List<Double> values) {
    List<Double> sorted = values.stream().sorted().toList();
    int half = sorted.size() / 2;
    return sorted.size() % 2 == 1
        ? sorted.get(half)
        : (sorted.get(half - 1) + sorted.get(half)) / 2;
  }

  private Object runUnder(PlanMode mode, PlanQuery query, int salt) {
    if (mode == PlanMode.AUTO) {
      return query.run(salt);
    }
    return inTransaction(() -> {
      em.createNativeQuery("set local plan_cache_mode = " + mode.setting).executeUpdate();
      return query.run(salt);
    });
  }

  private int salts;

  /**
   * A new statement text for each series. A pooled connection keeps its server-side statements, and
   * PostgreSQL chooses their plan on the cost of all their past executions: without it, a series
   * would inherit the choice of the one before.
   */
  private int nextSalt() {
    return ++salts;
  }

  /** {@link #query()} for any caller and any teams, null being all of them. */
  private RouteQuery planQuery(@Nullable Long userId, @Nullable Set<Long> teamIds) {
    return RouteQuery.builder()
        .domainId(domain.getId())
        .userId(userId)
        .teamIds(teamIds)
        .includeDeleted(false)
        .platformAdmin(false)
        .build();
  }

  /** {@code RouteRepository.mvtTile} as of 2026-12-26, plus the salt. */
  private byte[] ordinaryTile(RouteQuery query, int z, int x, int y, int salt) {
    PedalonsQuery pedalonsQuery = routeRepository.getPedalonsQuery(query, true, ORDINARY_SHAPE);
    pedalonsQuery
        .and(
            "st_intersects(gt.geometry, :tileEnvelope) = true",
            Map.of("tileEnvelope", TileUtils.tileEnvelope4326(z, x, y)))
        .and("te.id <> -" + salt, Map.of())
        .addParam("z", z)
        .addParam("x", x)
        .addParam("y", y);
    TypedQuery<byte[]> typedQuery = em.createQuery(pedalonsQuery.getStringQuery(), byte[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);
    byte[] tile = typedQuery.getSingleResult();
    return tile == null ? new byte[0] : tile;
  }

  /** {@code RouteRepository.bounds} as of 2026-12-26, plus the salt. */
  private Object[] ordinaryBounds(RouteQuery query, int salt) {
    PedalonsQuery pedalonsQuery =
        routeRepository
            .getPedalonsQuery(query, true, ORDINARY_BOUNDS_SHAPE)
            .and("te.id <> -" + salt, Map.of());
    TypedQuery<Object[]> typedQuery =
        em.createQuery(pedalonsQuery.getStringQuery(), Object[].class);
    pedalonsQuery.getParams().forEach(typedQuery::setParameter);
    return typedQuery.getSingleResult();
  }

  // ==================== Same counts ====================

  /** Both forms, outside any tile: every route of the team, route by route. */
  private void checkSameCounts(String what) {
    Map<Long, Long> legacy =
        counts(
            "select te.id, "
                + LegacyRouteRideCount.of("te")
                + " from Route te where te.team.id = :team",
            merge(LegacyRouteRideCount.params(now), Map.of("team", team.getId())));
    Map<Long, Long> joined =
        counts(
            "select te.id, " + RouteRideCount.COUNT + " from Route te" + RouteRideCount.join("te"),
            RouteRideCount.params(team.getId(), now));
    assertEquals(legacy, joined, "counts differ, " + what);
    line(
        "- comptes identiques, "
            + what
            + " : "
            + joined.size()
            + " parcours roulés, "
            + joined.values().stream().mapToLong(Long::longValue).sum()
            + " passages, maximum "
            + joined.values().stream().mapToLong(Long::longValue).max().orElse(0));
  }

  private Map<Long, Long> counts(String hql, Map<String, Object> params) {
    return inTransaction(() -> {
      TypedQuery<Object[]> query = em.createQuery(hql, Object[].class);
      params.forEach(query::setParameter);
      Map<Long, Long> counts = new TreeMap<>();
      for (Object[] row : query.getResultList()) {
        long n = ((Number) row[1]).longValue();
        if (n > 0) {
          counts.put((Long) row[0], n);
        }
      }
      return counts;
    });
  }

  private static Map<String, Object> merge(Map<String, Object> a, Map<String, Object> b) {
    Map<String, Object> merged = new TreeMap<>(a);
    merged.putAll(b);
    return merged;
  }

  // ==================== Data ====================

  private Samples samples(User owner) {
    Route route = dataService.createRoute(team, owner, "Bench Sample", Visibility.TEAM);
    Ride ride = dataService.createRide(team, owner, "Bench Sample Ride", "bench-sample-ride", now);
    RideGroup group = dataService.createRideGroup(owner, ride, "Bench Sample Group");
    Trip trip = dataService.createTrip(team, owner, "Bench Sample Trip", now);
    TripStage stage = dataService.createTripStage(owner, trip, "Bench Sample Stage", now);
    long track =
        ((Number)
                inTransaction(() ->
                    em.createNativeQuery("select id from gpx_tracks where route_id = :route")
                        .setParameter("route", route.getId())
                        .getSingleResult()))
            .longValue();
    // The samples only lend their columns: future, so they never weigh.
    Instant future = now.plus(3650, ChronoUnit.DAYS);
    sql(
        "update team_entities set date_time = :future where id in (:ride, :trip, :stage)",
        Map.of(
            "future", future, "ride", ride.getId(), "trip", trip.getId(), "stage", stage.getId()));
    sql(
        "update ride_groups set start_at = :future where id = :group",
        Map.of("future", future, "group", group.getId()));
    return new Samples(
        route.getId(), track, ride.getId(), group.getId(), trip.getId(), stage.getId());
  }

  /**
   * Sinuous loops that all leave from the same point, the favourites ridden far more often than
   * the others; rides and trips over the last three years, one in twenty still to come.
   */
  private void fill(Volumes v) {
    inTransaction(() -> {
      em.createNativeQuery("select setseed(0.216)").getSingleResult();
      // Routes of the measured team, then those of another team (the rest of the database).
      clone(
          "team_entities",
          samples.route(),
          v.routes(),
          Map.of(
              "id", ROUTES + " + n",
              "slug", "'bench-r' || n",
              "name", "'Parcours ' || n"));
      clone(
          "team_entities",
          samples.route(),
          v.otherRoutes(),
          Map.of(
              "id",
              OTHER_ROUTES + " + n",
              "team_id",
              String.valueOf(otherTeam.getId()),
              "slug",
              "'bench-o' || n",
              "name",
              "'Autre ' || n"));
      clone(
          "gpx_tracks",
          samples.track(),
          v.routes(),
          Map.of("id", TRACKS + " + n", "route_id", ROUTES + " + n", "geometry", loop("n")));
      clone(
          "gpx_tracks",
          samples.track(),
          v.otherRoutes(),
          Map.of(
              "id", OTHER_TRACKS + " + n",
              "route_id", OTHER_ROUTES + " + n",
              "geometry", loop("(n + 100000)")));
      clone(
          "team_entities",
          samples.ride(),
          v.rides(),
          Map.of("id", RIDES + " + n", "slug", "'bench-ride' || n", "date_time", when("n", "0")));
      clone(
          "ride_groups",
          samples.group(),
          v.groups(),
          Map.of(
              "id", GROUPS + " + n",
              "ride_id", RIDES + " + 1 + (n % " + v.rides() + ")",
              "sort_order", "n",
              "start_at", when("(1 + (n % " + v.rides() + "))", "0"),
              "route_id", ROUTES + " + " + favourite(v.routes(), "random()")));
      // One trip in two has a route of its own; its first stage rides the same one.
      clone(
          "team_entities",
          samples.trip(),
          v.trips(),
          Map.of(
              "id",
              TRIPS + " + n",
              "slug",
              "'bench-trip' || n",
              "date_time",
              when("n", "0"),
              "route_id",
              "case when n % 2 = 0 then "
                  + ROUTES
                  + " + "
                  + favourite(v.routes(), ownDraw("n"))
                  + " end"));
      clone(
          "team_entities",
          samples.stage(),
          v.trips() * STAGES_PER_TRIP,
          Map.of(
              "id", STAGES + " + n",
              "slug", "'bench-stage' || n",
              "trip_id", TRIPS + " + " + tripOf("n"),
              "date_time", when(tripOf("n"), "((n - 1) % " + STAGES_PER_TRIP + ")"),
              "route_id",
                  "case when (n - 1) % "
                      + STAGES_PER_TRIP
                      + " = 0 then "
                      + ROUTES
                      + " + "
                      + favourite(v.routes(), ownDraw(tripOf("n")))
                      + " else "
                      + ROUTES
                      + " + "
                      + favourite(v.routes(), "random()")
                      + " end"));
      return null;
    });
    analyze();
  }

  /** The trip, from 1, of stage {@code n}, from 1. */
  private static String tripOf(String n) {
    return "(1 + (" + n + " - 1) / " + STAGES_PER_TRIP + ")";
  }

  /** A draw in [0, 1) that depends on the trip only, so the trip and its first stage agree. */
  private static String ownDraw(String n) {
    return "((" + n + " * 0.6180339887) - floor(" + n + " * 0.6180339887))";
  }

  /** A route number from 1 to {@code routes}, the low numbers far more often. */
  private static String favourite(int routes, String draw) {
    return "(1 + floor(" + routes + " * power(" + draw + ", 2))::bigint)";
  }

  /** A start over the last three years; one in twenty a month ahead instead. */
  private static String when(String n, String plusDays) {
    return "case when "
        + n
        + " % 20 = 0 then now() + interval '30 days' else now() - make_interval(days => (("
        + n
        + " * 37) % 1000 + 1)::int) end + make_interval(days => ("
        + plusDays
        + ")::int)";
  }

  /**
   * A loop of 684 points from the common start, 61 km on average (37 to 85), its direction, its
   * size and its wobble set by {@code n}.
   */
  private static String loop(String n) {
    return loop(n, String.valueOf(START_LON), String.valueOf(START_LAT));
  }

  /** The same loop from another start, {@code lon} and {@code lat} being SQL expressions. */
  private static String loop(String n, String lon, String lat) {
    String theta = "(" + n + " * 2.399963)";
    String t = "(2 * pi() * k / 683.0)";
    String radius =
        "(0.087 * (0.6 + 0.8 * ("
            + n
            + " * 0.381966 - floor("
            + n
            + " * 0.381966))) * (1 + 0.08 * sin((5 + "
            + n
            + " % 7) * "
            + t
            + ")))";
    return "(select st_setsrid(st_makeline(st_makepoint("
        + lon
        + " + 1.47 * "
        + radius
        + " * (cos("
        + theta
        + " + "
        + t
        + ") - cos("
        + theta
        + ")), "
        + lat
        + " + "
        + radius
        + " * (sin("
        + theta
        + " + "
        + t
        + ") - sin("
        + theta
        + "))) order by k), 4326) from generate_series(0, 683) k)";
  }

  /**
   * Copies the row {@code sample} of {@code table} {@code count} times, {@code n} running from 1,
   * each column of {@code overrides} taking its expression instead: whatever columns the migrations
   * made mandatory are filled as the application filled them.
   */
  private void clone(String table, long sample, int count, Map<String, String> overrides) {
    @SuppressWarnings("unchecked")
    List<String> columns =
        em.createNativeQuery(
                "select column_name from information_schema.columns"
                    + " where table_schema = current_schema() and table_name = :table"
                    + " and is_generated = 'NEVER' order by ordinal_position")
            .setParameter("table", table)
            .getResultList();
    String select =
        columns.stream()
            .map(c -> overrides.containsKey(c) ? overrides.get(c) : "s.\"" + c + "\"")
            .collect(Collectors.joining(", "));
    em.createNativeQuery(
            "insert into "
                + table
                + " ("
                + columns.stream().map(c -> "\"" + c + "\"").collect(Collectors.joining(", "))
                + ") select "
                + select
                + " from "
                + table
                + " s, generate_series(1, "
                + count
                + ") n where s.id = "
                + sample)
        .executeUpdate();
  }

  /** Keeps the first {@code trips} trips and their stages. */
  private void keepTrips(int trips) {
    sql(
        "delete from team_entities where id > :lastStage and id < :stagesEnd",
        Map.of("lastStage", STAGES + (long) trips * STAGES_PER_TRIP, "stagesEnd", STAGES + ROUTES));
    sql(
        "delete from team_entities where id > :lastTrip and id < :tripsEnd",
        Map.of("lastTrip", TRIPS + trips, "tripsEnd", TRIPS + ROUTES));
    analyze();
  }

  private void wipe() {
    sql(
        "delete from ride_groups where id >= :from and id < :to",
        Map.of("from", GROUPS, "to", TRIPS));
    sql(
        "delete from gpx_tracks where id >= :from and id < :to",
        Map.of("from", TRACKS, "to", RIDES));
    sql(
        "delete from team_entities where id >= :from and id < :to",
        Map.of("from", STAGES, "to", STAGES + ROUTES));
    sql(
        "delete from team_entities where id >= :from and id < :to",
        Map.of("from", ROUTES, "to", STAGES));
  }

  private void analyze() {
    sql("analyze team_entities", Map.of());
    sql("analyze ride_groups", Map.of());
    sql("analyze gpx_tracks", Map.of());
  }

  private void describe(Volumes v, int trips) {
    line("");
    line("### Jeu « " + v.name() + " »");
    line("");
    line(
        "- équipe mesurée : "
            + v.routes()
            + " parcours, "
            + v.rides()
            + " sorties, "
            + v.groups()
            + " groupes, "
            + trips
            + " voyages de "
            + STAGES_PER_TRIP
            + " étapes");
    line("- toute la base : " + scalar("select count(*) from gpx_tracks") + " pistes");
    line(
        "- traces : "
            + scalar(
                "select round(avg(st_npoints(geometry))) || ' points et ' ||"
                    + " round(avg(st_length(geometry::geography)) / 1000) || ' km en moyenne'"
                    + " from gpx_tracks where id >= "
                    + TRACKS
                    + " and id < "
                    + OTHER_TRACKS));
  }

  private Object scalar(String sql) {
    return inTransaction(() -> em.createNativeQuery(sql).getSingleResult());
  }

  private void sql(String sql, Map<String, Object> params) {
    inTransaction(() -> {
      Query query = em.createNativeQuery(sql);
      params.forEach(query::setParameter);
      return query.executeUpdate();
    });
  }

  private static <T> T inTransaction(Supplier<T> work) {
    return QuarkusTransaction.requiringNew().timeout(1800).call(work::get);
  }

  private void line(String text) {
    report.append(text).append('\n');
  }
}

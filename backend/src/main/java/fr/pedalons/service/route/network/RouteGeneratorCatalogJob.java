package fr.pedalons.service.route.network;

import fr.pedalons.common.Crons;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.RouteGeneratorCatalogEntry;
import fr.pedalons.dto.routes.response.GeneratedRouteDto;
import fr.pedalons.enums.CompassPoint;
import fr.pedalons.enums.RouteGeneratorType;
import fr.pedalons.infrastructure.lock.SessionAdvisoryLock;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorException;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorGateway;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorV1.GenerateRequest;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorV1.GenerateResponse;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorV1.GeoPoint;
import fr.pedalons.infrastructure.routedetails.RouteGeneratorV1.Route;
import fr.pedalons.repository.route.GeneratorSourceRepository;
import fr.pedalons.repository.route.GeneratorSourceRepository.TeamRow;
import fr.pedalons.repository.route.RouteGeneratorCatalogRepository;
import fr.pedalons.repository.route.RouteGeneratorCatalogRepository.TeamStart;
import io.agroal.api.AgroalDataSource;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.sql.SQLException;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.LongSupplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The route generator's nightly catalog (docs/LEDGER_*.md API-207, lot 7, plan
 * docs/plans/archive/2026-11-15-generateur-parcours-osm.md §10.2 and §12 nonies): for the usual start of
 * each served team (its default start place, otherwise its location), one loop per bearing (8),
 * distance band ({@code distances-km}) and ride type (ROAD, and GRAVEL when the team has at least
 * {@code gravel-min-routes} gravel or MTB routes), chosen among {@code seeds} generations as the
 * sane one with the smallest share of the team's roads: the routes most unlike what the team
 * already rides, at the site's default cursor ({@code discovery}), so the promise « the team
 * first » holds.
 *
 * <p>Engine calls in series, within {@code pass-budget}: past it the pass stops and the cells not
 * done keep the previous night's; the teams with the oldest cells go first, so none is left out
 * night after night (docs/LEDGER_*.md API-312). No connection is held during a call; each team's cells are
 * written in one transaction. One pass at a time across the backends (advisory lock); the same
 * pass run again writes the same rows. Off by default ({@code enabled}): the load on the shared
 * engine is not measured yet.
 *
 * <p>Each engine answer: 200 with a sane route, the cell is written; 422 or nothing sane, the cell
 * is emptied (it no longer matches the graph); 409 {@code overlay_required}, the team keeps its
 * rows; 503 {@code overloaded}, one more try after Retry-After (at most 30 s), then the cell keeps
 * its row; 504 or a read timeout, the cell keeps its row; the engine off or unreachable ends the
 * pass. Logs and metrics never carry a coordinate, a name or a polyline.
 */
@ApplicationScoped
public class RouteGeneratorCatalogJob {

  private static final Logger LOG = Logger.getLogger(RouteGeneratorCatalogJob.class);

  /** The advisory lock's name: one pass at a time across the backends. */
  static final String LOCK_KEY = "route-generator-catalog";

  /** The distance a read without one is served for: the site's default (50 km). */
  static final double DEFAULT_KM = 50;

  static final Duration DEFAULT_RETRY_AFTER = Duration.ofSeconds(10);
  static final Duration MAX_RETRY_AFTER = Duration.ofSeconds(30);

  @ConfigProperty(name = "pedalons.route-generator.catalog.enabled", defaultValue = "false")
  boolean enabled;

  @ConfigProperty(name = "pedalons.route-generator.catalog.pass-budget", defaultValue = "PT45M")
  Duration passBudget;

  @ConfigProperty(name = "pedalons.route-generator.catalog.discovery", defaultValue = "0.25")
  double discovery;

  @ConfigProperty(
      name = "pedalons.route-generator.catalog.distances-km",
      defaultValue = "50,80,110")
  List<Integer> distancesKm;

  @ConfigProperty(name = "pedalons.route-generator.catalog.seeds", defaultValue = "3")
  int seeds;

  @ConfigProperty(name = "pedalons.route-generator.catalog.gravel-min-routes", defaultValue = "3")
  int gravelMinRoutes;

  @ConfigProperty(name = "pedalons.route-generator.catalog.max-age", defaultValue = "P3D")
  Duration maxAge;

  @Inject AgroalDataSource dataSource;
  @Inject GeneratorSourceRepository sourceRepository;
  @Inject RouteGeneratorCatalogRepository repository;
  @Inject RouteGeneratorGateway gateway;
  @Inject GeneratedRouteAscent ascent;
  @Inject RouteGeneratorMetrics metrics;

  private final AtomicBoolean running = new AtomicBoolean();
  private volatile Consumer<Duration> sleeper = RouteGeneratorOverlayJob.JobSleep::sleep;
  private volatile LongSupplier nanoTime = System::nanoTime;
  private volatile @Nullable Duration budgetOverride;
  private volatile @Nullable Boolean enabledOverride;

  /** What a pass did with a team. */
  public enum Outcome {
    /** Its cells were generated (some may have kept their row). */
    PREPARED,
    /** Dry run: what would be generated. */
    PLANNED,
    /** No default start place with a position and no location: nothing to generate from. */
    NO_START,
    /** The engine holds no overlay of the team: its rows are kept. */
    OVERLAY_REQUIRED,
    /** The pass ended (budget, engine gone, lock lost) during or before this team. */
    CUT
  }

  /**
   * @param teamId only this team (null: every served team)
   * @param dryRun list the teams and cells, call the engine for nothing and write nothing
   */
  public record Options(@Nullable Long teamId, boolean dryRun) {
    public static Options nightly() {
      return new Options(null, false);
    }
  }

  /** One team of a pass. */
  public record Item(
      long teamId,
      String teamSlug,
      Outcome outcome,
      List<RouteGeneratorType> types,
      int cells,
      int written,
      int emptied,
      int kept) {}

  /** What a pass did. {@code ran} is false when it did not start. */
  public record Report(boolean ran, @Nullable String graphId, List<Item> items, Counts counts) {
    static Report skipped() {
      return new Report(false, null, List.of(), new Counts(0, 0, 0, 0, 0));
    }
  }

  /** The cells of a pass by outcome, and the engine calls. */
  public record Counts(int teams, int written, int emptied, int kept, int calls) {}

  /** The end of a pass. */
  private static final class PassEnded extends Exception {
    PassEnded(String message) {
      super(message, null, false, false);
    }
  }

  /** The engine holds no overlay of the team. */
  private static final class OverlayMissing extends Exception {
    OverlayMissing() {
      super(null, null, false, false);
    }
  }

  /** For the tests: no real sleep before a retry. */
  public void setSleeperForTest(@Nullable Consumer<Duration> sleeper) {
    this.sleeper = sleeper == null ? RouteGeneratorOverlayJob.JobSleep::sleep : sleeper;
  }

  /** For the tests: another budget than the configured one; null restores it. */
  public void setPassBudgetForTest(@Nullable Duration budget) {
    this.budgetOverride = budget;
  }

  /** For the tests: switch the catalog off or on; null restores the configuration. */
  public void setEnabledForTest(@Nullable Boolean enabled) {
    this.enabledOverride = enabled;
  }

  /** For the tests: the clock the budget is measured on; null restores {@code System.nanoTime}. */
  public void setNanoTimeForTest(@Nullable LongSupplier nanoTime) {
    this.nanoTime = nanoTime == null ? System::nanoTime : nanoTime;
  }

  static double defaultKm() {
    return DEFAULT_KM;
  }

  /** The bands, sorted, as configured. */
  public List<Integer> distancesKm() {
    return distancesKm.stream().sorted().toList();
  }

  /** Whether a pass runs on this instance (for the tests of the manual trigger). */
  public boolean running() {
    return running.get();
  }

  /** Whether the catalog is on: off, a read answers empty and no pass runs. */
  public boolean enabled() {
    Boolean override = enabledOverride;
    return override == null ? enabled : override;
  }

  @Scheduled(
      cron = "{pedalons.route-generator.catalog.cron}",
      timeZone = Crons.ZONE,
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void run() {
    try {
      runOnce(Instant.now(), Options.nightly());
    } catch (RuntimeException e) {
      LOG.error("Route generator catalog pass failed", e);
    }
  }

  /**
   * Starts a pass on a thread of its own, for the manual trigger.
   *
   * @return false when nothing started: off, no key, the engine does not serve the generator, or a
   *     pass already runs on this instance
   */
  public boolean startInBackground(Options options) {
    RouteGeneratorGateway.Availability availability = preflight();
    if (availability == null || !running.compareAndSet(false, true)) {
      return false;
    }
    try {
      Thread thread =
          new Thread(
              () -> {
                try {
                  lockedPass(Instant.now(), options, availability);
                } catch (RuntimeException e) {
                  LOG.error("Route generator catalog pass failed", e);
                } finally {
                  running.set(false);
                }
              },
              "route-generator-catalog");
      thread.setDaemon(true);
      thread.start();
    } catch (RuntimeException e) {
      running.set(false);
      throw e;
    }
    return true;
  }

  private RouteGeneratorGateway.@Nullable Availability preflight() {
    if (!enabled()) {
      LOG.info("Route generator catalog: switched off");
      return null;
    }
    if (!gateway.configured()) {
      LOG.info("Route generator catalog: no namespace key configured, nothing to do");
      return null;
    }
    RouteGeneratorGateway.Availability availability = gateway.availability(true);
    if (!availability.usable()) {
      LOG.info("Route generator catalog: the engine does not serve the generator, nothing to do");
      return null;
    }
    return availability;
  }

  /**
   * One pass. Public for the tests and the manual trigger. A dry run takes no lock, calls the engine
   * for nothing and writes nothing.
   */
  public Report runOnce(Instant now, Options options) {
    RouteGeneratorGateway.Availability availability = preflight();
    if (availability == null) {
      return Report.skipped();
    }
    if (options.dryRun()) {
      return pass(now, options, availability, () -> true);
    }
    if (!running.compareAndSet(false, true)) {
      LOG.info("Route generator catalog: a pass is already running here");
      return Report.skipped();
    }
    try {
      return lockedPass(now, options, availability);
    } finally {
      running.set(false);
    }
  }

  private Report lockedPass(
      Instant now, Options options, RouteGeneratorGateway.Availability availability) {
    SessionAdvisoryLock lock;
    try {
      lock = SessionAdvisoryLock.tryAcquire(dataSource, LOCK_KEY, "Route generator catalog");
    } catch (SQLException e) {
      throw new IllegalStateException("Route generator catalog: lock failed", e);
    }
    if (lock == null) {
      LOG.info("Route generator catalog: another backend runs the pass");
      return Report.skipped();
    }
    try (lock) {
      return pass(now, options, availability, lock::held);
    }
  }

  /** The state of a pass, shared by its teams. */
  private final class Pass {
    final long started = nanoTime.getAsLong();
    final Duration budget = budgetOverride == null ? passBudget : budgetOverride;
    final BooleanSupplier held;
    int calls;
    @Nullable String endedBy;

    Pass(BooleanSupplier held) {
      this.held = held;
    }

    /** Whether the pass must stop before its next engine call. */
    boolean over() {
      if (endedBy != null) {
        return true;
      }
      if (!held.getAsBoolean()) {
        endedBy = "the advisory lock was lost";
      } else if (nanoTime.getAsLong() - started >= budget.toNanos()) {
        endedBy = "the pass budget of " + budget + " is spent";
      }
      return endedBy != null;
    }
  }

  private Report pass(
      Instant now,
      Options options,
      RouteGeneratorGateway.Availability availability,
      BooleanSupplier held) {
    Pass pass = new Pass(held);
    List<TeamRow> all = QuarkusTransaction.requiringNew().call(() -> sourceRepository.listTeams());
    Map<Long, TeamStart> starts = QuarkusTransaction.requiringNew().call(() -> repository.starts());
    Map<Long, Instant> oldest =
        QuarkusTransaction.requiringNew().call(() -> repository.oldestPreparedAt());
    // The oldest cells first, a team without any before all: the teams a pass cut by its budget
    // leaves out are the first ones of a next pass (docs/LEDGER_*.md API-312). Ties by id.
    List<TeamRow> teams =
        all.stream()
            .filter(TeamRow::served)
            .filter(t -> options.teamId() == null || t.id() == options.teamId())
            .sorted(
                Comparator.comparing((TeamRow t) -> oldest.getOrDefault(t.id(), Instant.MIN))
                    .thenComparingLong(TeamRow::id))
            .toList();
    List<Item> items = new ArrayList<>();
    int written = 0;
    int emptied = 0;
    int kept = 0;
    for (TeamRow team : teams) {
      TeamStart start = starts.get(team.id());
      Item item = handle(team, start, now, options, availability, pass);
      items.add(item);
      written += item.written();
      emptied += item.emptied();
      kept += item.kept();
    }
    Duration took = Duration.ofNanos(nanoTime.getAsLong() - pass.started);
    if (!options.dryRun()) {
      List<Long> served = all.stream().filter(TeamRow::served).map(TeamRow::id).toList();
      int purged =
          QuarkusTransaction.requiringNew().call(() -> repository.purge(served, now.minus(maxAge)));
      metrics.catalogPassTime(took);
      if (pass.endedBy == null) {
        metrics.catalogPassSucceeded(now);
      } else {
        LOG.warnf("Route generator catalog: pass ended early: %s", pass.endedBy);
      }
      if (purged > 0) {
        LOG.infof("Route generator catalog: %d row(s) purged", purged);
      }
    }
    Counts counts = new Counts(teams.size(), written, emptied, kept, pass.calls);
    LOG.infof(
        "Route generator catalog: %s%d team(s), %d cell(s) written, %d emptied, %d kept,"
            + " %d engine call(s), %d s, graph %s",
        options.dryRun() ? "dry run, " : "",
        counts.teams(),
        counts.written(),
        counts.emptied(),
        counts.kept(),
        counts.calls(),
        took.toSeconds(),
        availability.graphId());
    return new Report(true, availability.graphId(), items, counts);
  }

  /** The ride types of a team: ROAD, and GRAVEL when it rides enough off the road. Never MTB. */
  List<RouteGeneratorType> typesOf(TeamStart start) {
    return start.offroad() >= gravelMinRoutes
        ? List.of(RouteGeneratorType.ROAD, RouteGeneratorType.GRAVEL)
        : List.of(RouteGeneratorType.ROAD);
  }

  /** What became of one cell. */
  private enum CellOutcome {
    WRITTEN,
    EMPTIED,
    KEPT
  }

  /** A cell and, when written, its new row. */
  private record Cell(
      RouteGeneratorType type,
      int distanceKm,
      CompassPoint bearing,
      CellOutcome outcome,
      @Nullable RouteGeneratorCatalogEntry entry) {}

  private Item handle(
      TeamRow team,
      @Nullable TeamStart start,
      Instant now,
      Options options,
      RouteGeneratorGateway.Availability availability,
      Pass pass) {
    String ref = TsidUtils.toString(team.id());
    if (start == null || !start.hasStart()) {
      LOG.infof("Route generator catalog: team %s skipped, it has no start", ref);
      return new Item(team.id(), team.slug(), Outcome.NO_START, List.of(), 0, 0, 0, 0);
    }
    List<RouteGeneratorType> types = typesOf(start);
    List<Integer> bands = distancesKm();
    int planned = types.size() * bands.size() * CompassPoint.values().length;
    if (options.dryRun()) {
      return new Item(team.id(), team.slug(), Outcome.PLANNED, types, planned, 0, 0, 0);
    }
    long t0 = nanoTime.getAsLong();
    GeoPoint from = new GeoPoint(start.lat(), start.lon());
    List<Cell> done = new ArrayList<>();
    Outcome outcome = Outcome.PREPARED;
    cells:
    for (RouteGeneratorType type : types) {
      for (int km : bands) {
        for (CompassPoint bearing : CompassPoint.values()) {
          if (pass.over()) {
            outcome = Outcome.CUT;
            break cells;
          }
          try {
            done.add(cell(ref, team, from, type, km, bearing, now, availability, pass));
          } catch (OverlayMissing e) {
            LOG.infof("Route generator catalog: team %s skipped, its roads are not prepared", ref);
            return new Item(
                team.id(), team.slug(), Outcome.OVERLAY_REQUIRED, types, planned, 0, 0, planned);
          } catch (PassEnded e) {
            pass.endedBy = e.getMessage();
            outcome = Outcome.CUT;
            break cells;
          }
        }
      }
    }
    boolean complete = outcome == Outcome.PREPARED;
    QuarkusTransaction.requiringNew()
        .run(() -> {
          for (Cell c : done) {
            if (c.outcome() == CellOutcome.KEPT) {
              continue;
            }
            repository.deleteCell(team.id(), c.type(), c.distanceKm(), c.bearing());
            if (c.entry() != null) {
              repository.insert(team.id(), c.entry());
            }
          }
          if (complete) {
            repository.deleteOutside(team.id(), types, bands);
          }
        });
    int written = (int) done.stream().filter(c -> c.outcome() == CellOutcome.WRITTEN).count();
    int emptied = (int) done.stream().filter(c -> c.outcome() == CellOutcome.EMPTIED).count();
    int kept = planned - written - emptied;
    LOG.infof(
        "Route generator catalog: team %s, %d cell(s), %d written, %d emptied, %d kept, %d s%s",
        ref,
        planned,
        written,
        emptied,
        kept,
        Duration.ofNanos(nanoTime.getAsLong() - t0).toSeconds(),
        complete ? "" : ", cut");
    return new Item(team.id(), team.slug(), outcome, types, planned, written, emptied, kept);
  }

  /** The best of {@code seeds} generations for one cell, or what the engine's answers say. */
  private Cell cell(
      String ref,
      TeamRow team,
      GeoPoint from,
      RouteGeneratorType type,
      int km,
      CompassPoint bearing,
      Instant now,
      RouteGeneratorGateway.Availability availability,
      Pass pass)
      throws OverlayMissing, PassEnded {
    String rideType = type.name().toLowerCase(Locale.ROOT);
    Double target =
        type == RouteGeneratorType.GRAVEL && availability.steersUnpaved(rideType)
            ? RouteGeneratorService.UNPAVED_USUAL
            : null;
    Route best = null;
    GeneratedRouteSanity.Verdict bestVerdict = null;
    GenerateRequest bestRequest = null;
    GenerateResponse bestAnswer = null;
    long bestSeed = 0;
    for (long seed = 0; seed < seeds; seed++) {
      if (seed > 0 && pass.over()) {
        // Out of budget within a cell: what the earlier seeds gave still counts
        break;
      }
      GenerateRequest request =
          new GenerateRequest(
              from, null, bearing.name(), km * 1000.0, rideType, discovery, seed, target);
      GenerateResponse answer;
      try {
        answer = generate(ref, request, pass);
      } catch (RouteGeneratorException e) {
        switch (e.kind()) {
          case OUT_OF_COVERAGE, GENERATION_FAILED -> {
            continue;
          }
          case OVERLAY_REQUIRED -> throw new OverlayMissing();
          case OVERLOADED, TIMEOUT, READ_TIMEOUT -> {
            String outcome =
                e.kind() == RouteGeneratorException.Kind.OVERLOADED ? "busy" : "timeout";
            metrics.catalogCell(outcome);
            return new Cell(type, km, bearing, CellOutcome.KEPT, null);
          }
          case DATA_UNAVAILABLE, NO_ANSWER, NOT_CONFIGURED ->
              throw new PassEnded(
                  "the engine is unavailable (" + e.kind().name().toLowerCase(Locale.ROOT) + ")");
          default -> {
            metrics.catalogCell("failed");
            LOG.errorf(
                "Route generator catalog: team %s, unexpected answer: %s", ref, e.getMessage());
            return new Cell(type, km, bearing, CellOutcome.KEPT, null);
          }
        }
      }
      for (Route route : answer.routes() == null ? List.<Route>of() : answer.routes()) {
        GeneratedRouteSanity.Verdict verdict = GeneratedRouteSanity.check(request, route);
        if (!verdict.sane()) {
          metrics.dropped(verdict.failed().name());
          continue;
        }
        if (best == null || route.teamShare() < best.teamShare()) {
          best = route;
          bestVerdict = verdict;
          bestRequest = request;
          bestAnswer = answer;
          bestSeed = seed;
        }
      }
    }
    if (best == null) {
      metrics.catalogCell("emptied");
      return new Cell(type, km, bearing, CellOutcome.EMPTIED, null);
    }
    GeneratedRouteAscent.Gain gain = ascent.compute(List.of(best.polyline())).getFirst();
    GeneratedRouteDto dto =
        RouteGeneratorService.toDto(best, bestVerdict, gain, bestRequest, bestAnswer.offroad());
    metrics.catalogCell("written");
    return new Cell(
        type,
        km,
        bearing,
        CellOutcome.WRITTEN,
        entry(team, from, type, km, bearing, bestSeed, dto, bestAnswer.graphId(), now));
  }

  /** One generation, with a single retry when the engine is overloaded. */
  private GenerateResponse generate(String ref, GenerateRequest request, Pass pass) {
    try {
      pass.calls++;
      return gateway.generate(ref, request);
    } catch (RouteGeneratorException e) {
      if (e.kind() != RouteGeneratorException.Kind.OVERLOADED) {
        throw e;
      }
      Duration wait = e.retryAfter() == null ? DEFAULT_RETRY_AFTER : e.retryAfter();
      sleeper.accept(wait.compareTo(MAX_RETRY_AFTER) > 0 ? MAX_RETRY_AFTER : wait);
      pass.calls++;
      return gateway.generate(ref, request);
    }
  }

  private RouteGeneratorCatalogEntry entry(
      TeamRow team,
      GeoPoint from,
      RouteGeneratorType type,
      int km,
      CompassPoint bearing,
      long seed,
      GeneratedRouteDto dto,
      @Nullable String graphId,
      Instant now) {
    RouteGeneratorCatalogEntry e = new RouteGeneratorCatalogEntry();
    e.setDomainId(team.domainId());
    e.setRideType(type);
    e.setDistanceKm(km);
    e.setBearing(bearing);
    e.setStartLat(from.lat());
    e.setStartLon(from.lon());
    e.setSeed(seed);
    e.setDiscovery(discovery);
    e.setPolyline(dto.polyline());
    e.setDistanceM(dto.distanceM());
    e.setAscentM(dto.ascentM());
    e.setDescentM(dto.descentM());
    e.setBearingDeviationDeg(dto.bearingDeviationDeg());
    e.setTeamShare(dto.teamShare());
    e.setUnpavedShare(dto.unpavedShare());
    e.setUnpavedTarget(dto.unpavedTarget());
    e.setUnpavedTargetReached(dto.unpavedTargetReached());
    e.setSharedM(dto.sharedM());
    e.setCrossings(dto.crossings());
    e.setMinLon(dto.bounds().minLon());
    e.setMinLat(dto.bounds().minLat());
    e.setMaxLon(dto.bounds().maxLon());
    e.setMaxLat(dto.bounds().maxLat());
    e.setGraphId(graphId);
    e.setPreparedAt(now);
    return e;
  }
}

package fr.pedalons.service.weather;

import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.repository.gpx.GpxPreviewRepository;
import fr.pedalons.repository.gpx.PreviewWeatherRow;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.trip.TripStageRepository;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.weather.RideWeatherCalculator.LegInput;
import fr.pedalons.service.weather.RideWeatherPlans.RidePlan;
import fr.pedalons.service.weather.TripWeatherPlans.StagePlan;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BinaryOperator;
import org.jboss.logging.Logger;

/**
 * Decides which cells the cache needs, never calling the provider.
 *
 * <p>Every five minutes, the published rides leaving by seven days ahead and not over yet — the
 * window the read side shows ({@code RideWeatherService#isOutOfRange}: a ride over is {@code
 * OUT_OF_RANGE}, one under way is not, docs/LEDGER_*.md API-170), so no cell is fetched for a
 * forecast nobody can see:
 * their departure cell and the cell of each forecast point of each group, with the passage nearest
 * to now. The same for the dated GPX previews, as a ride without group (docs/LEDGER_*.md API-153). The same for the trip stages in that window, and the trips without stages: the
 * cell of each forecast point of their leg ({@link TripWeatherPlans}). Each cell is upserted with that demand ({@code WeatherCellRepository#upsertDemand}); the
 * refresh interval follows from it ({@link WeatherRefreshPolicy}). Deterministic in the rides and
 * the clock, so a tick replayed — or run by both backends of a rolling deploy — writes the same
 * rows.
 *
 * <p>Across all domains: the cache is global (see {@code fr.pedalons.domain.weather}).
 */
@ApplicationScoped
public class WeatherPlanner {

  private static final Logger LOG = Logger.getLogger(WeatherPlanner.class);

  /** Dated previews read in one pass, the soonest first. */
  static final int MAX_PREVIEWS_PER_PASS = 500;

  @Inject RideRepository rideRepository;
  @Inject RideWeatherPlans plans;
  @Inject TripStageRepository tripStageRepository;
  @Inject TripRepository tripRepository;
  @Inject GpxPreviewRepository gpxPreviewRepository;
  @Inject TripWeatherPlans tripPlans;
  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherFetchWorker fetchWorker;
  @Inject WeatherFetchWake fetchWake;
  @Inject WeatherObjectIndex objectIndex;

  @Scheduled(every = "5m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    if (!fetchWorker.isEnabled()) {
      return;
    }
    try {
      int cells = plan(Instant.now());
      LOG.debugf("Weather planner: %d cell(s) in demand", cells);
    } catch (Exception e) {
      LOG.error("Weather planning failed", e);
    }
  }

  /**
   * One planning pass. Public for the tests, which run with the scheduler off.
   *
   * <p>The demand is read in one transaction, then each cell is upserted in its own: the planner
   * never holds a {@code weather_cells} row lock while it waits for another. One pass holding them
   * all to the end, in {@code HashMap} order, closed a cycle with the fetch worker's store
   * transaction — which locks the same rows, in its own order, until it commits — and PostgreSQL
   * aborted one side: the worker's, the provider's answer was thrown away and the batch put into
   * backoff. The same between the two planners of a rolling deploy. Each upsert is idempotent, so a
   * pass cut short loses nothing the next tick does not write again (docs/LEDGER_*.md API-100).
   */
  public int plan(Instant now) {
    Map<CellKey, Set<ObjectRef>> index = WeatherObjectIndex.newBuilder();
    Map<CellKey, Instant> demand =
        new HashMap<>(QuarkusTransaction.requiringNew().call(() -> demand(now, index)));
    // One upsert for both: written one after the other, the previews' passage replaced the rides'
    // on a cell they share, and a ride leaving tomorrow was refreshed at the pace of a preview
    // dated the day after — every 6 h, while its reader flags it STALE after 2 (docs/LEDGER_*.md
    // API-211).
    previewsDemand(now, index).forEach((cell, need) -> demand.merge(cell, need, nearest(now)));
    objectIndex.replaceWith(index);
    upsert(demand, now);
    return demand.size();
  }

  /**
   * The dated previews, read apart from the rides: their number is the people's, not the teams',
   * and a failure or a slow read here must not cost the rides their pass. Never throws.
   */
  private Map<CellKey, Instant> previewsDemand(Instant now, Map<CellKey, Set<ObjectRef>> index) {
    try {
      return QuarkusTransaction.requiringNew().call(() -> readPreviewsDemand(now, index));
    } catch (Exception e) {
      LOG.error("Weather planning of the GPX previews failed", e);
      return Map.of();
    }
  }

  /**
   * Merges two needs of one cell, each already resolved by {@link #demand(List, List, Instant)}: a
   * passage ahead wins over {@code now} (a cell only behind us), the nearer of two ahead otherwise.
   */
  static BinaryOperator<Instant> nearest(Instant now) {
    return (a, b) -> {
      if (!a.isAfter(now)) {
        return b;
      }
      if (!b.isAfter(now)) {
        return a;
      }
      return a.isBefore(b) ? a : b;
    };
  }

  private Map<CellKey, Instant> readPreviewsDemand(
      Instant now, Map<CellKey, Set<ObjectRef>> index) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    List<PreviewWeatherRow> previews =
        gpxPreviewRepository.findForWeather(now, until, MAX_PREVIEWS_PER_PASS);
    List<RidePlan> previewPlans = plans.previewPlans(previews);
    indexRides(index, ChangeType.PREVIEW, previewPlans);
    return demand(previewPlans, List.of(), now);
  }

  private void upsert(Map<CellKey, Instant> demand, Instant now) {
    upsert(demand, now, false);
  }

  /**
   * @param keepNearer whether a nearer passage still ahead, asked for by a recent planning pass,
   *     stays: true for one preview planned alone ({@link #planPreview}), which knows nothing of the
   *     rides and the other previews over the same cells, and must not push their passage back
   *     until the next pass (docs/LEDGER_*.md API-211). A full pass knows all the demand and writes it as it is.
   */
  private void upsert(Map<CellKey, Instant> demand, Instant now, boolean keepNearer) {
    for (Map.Entry<CellKey, Instant> entry : demand.entrySet()) {
      CellKey key = entry.getKey();
      QuarkusTransaction.requiringNew()
          .run(() -> {
            Instant need = entry.getValue();
            if (keepNearer) {
              need = nearest(now).apply(need, recentNeed(key, now));
            }
            cellRepository.upsertDemand(
                key.latIdx(),
                key.lonIdx(),
                key.eleBand(),
                key.centerLat(),
                key.centerLon(),
                need,
                WeatherRefreshPolicy.ttl(need, now),
                now);
          });
    }
  }

  /**
   * The passage a planning pass of the last {@code WeatherFetchWorker#DEMAND_FRESHNESS} wrote on
   * this cell, or {@code now} when there is none still ahead.
   */
  private Instant recentNeed(CellKey key, Instant now) {
    WeatherCell cell = cellRepository.findByKey(key.latIdx(), key.lonIdx(), key.eleBand());
    if (cell == null
        || cell.getNearestNeedAt() == null
        || cell.getLastDemandAt().isBefore(now.minus(WeatherFetchWorker.DEMAND_FRESHNESS))) {
      return now;
    }
    return cell.getNearestNeedAt();
  }

  /**
   * The cells of one GPX preview, now (docs/LEDGER_*.md API-153). Public for the tests, without the
   * guard of {@link #requestPreview}; 0 when the preview is not dated within the window.
   */
  public int planPreview(long previewId, Instant now) {
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> previewDemand(previewId, now));
    objectIndex.add(new ObjectRef(ChangeType.PREVIEW, previewId), demand.keySet());
    upsert(demand, now, true);
    return demand.size();
  }

  /**
   * Asks for the cells of a preview that has just been saved with a date or a speed, so the person
   * does not wait for the next pass. Called after the commit of the save, with no lock held; never
   * fails: the next pass writes the same thing.
   */
  public void requestPreview(long previewId) {
    if (!fetchWorker.isEnabled()) {
      return;
    }
    try {
      planPreview(previewId, Instant.now());
    } catch (Exception e) {
      LOG.warnf(e, "Weather demand of preview %d failed", previewId);
    }
  }

  /**
   * The cells of one ride, now (docs/LEDGER_*.md API-240). Public for the tests, without the guard
   * of {@link #requestRide}; 0 when the ride is not published, or not within the window the pass
   * reads ({@code RideRepository#findForWeather}).
   */
  public int planRide(long rideId, Instant now) {
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> rideDemand(rideId, now));
    objectIndex.add(new ObjectRef(ChangeType.RIDE, rideId), demand.keySet());
    upsert(demand, now, true);
    return demand.size();
  }

  /**
   * The cells of one trip, now: its live stages, or its own leg when it has none (docs/LEDGER_*.md
   * API-240). Public for the tests, without the guard of {@link #requestTrip}.
   */
  public int planTrip(long tripId, Instant now) {
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> tripDemand(tripId, now));
    objectIndex.add(new ObjectRef(ChangeType.TRIP, tripId), demand.keySet());
    upsert(demand, now, true);
    return demand.size();
  }

  /**
   * Asks for the cells of a ride that has just been saved, so its first forecast does not wait for
   * the next pass (docs/LEDGER_*.md API-240). Called once the save is committed, with no lock held,
   * and not from a transaction callback ({@link WeatherDemandWake} runs it on its own thread);
   * never fails: the next pass writes the same thing. Does not wake the fetch.
   */
  public void requestRide(long rideId) {
    if (!fetchWorker.isEnabled()) {
      return;
    }
    try {
      planRide(rideId, Instant.now());
    } catch (Exception e) {
      LOG.warnf(e, "Weather demand of ride %d failed", rideId);
    }
  }

  /** As {@link #requestRide(long)}, for a trip. */
  public void requestTrip(long tripId) {
    if (!fetchWorker.isEnabled()) {
      return;
    }
    try {
      planTrip(tripId, Instant.now());
    } catch (Exception e) {
      LOG.warnf(e, "Weather demand of trip %d failed", tripId);
    }
  }

  private Map<CellKey, Instant> rideDemand(long rideId, Instant now) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    return rideRepository
        .findForWeather(rideId, now, until)
        .map(ride -> demand(List.of(plans.plan(ride)), List.of(), now))
        .orElse(Map.of());
  }

  private Map<CellKey, Instant> tripDemand(long tripId, Instant now) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    TripLegs legs =
        tripLegs(
            tripStageRepository.findForWeather(tripId, now, until),
            tripRepository.findStagelessForWeather(tripId, now, until));
    return demand(List.of(), legs.plans(), now);
  }

  /** The legs of trips, with the trip each one belongs to (same index). */
  private record TripLegs(List<StagePlan> plans, List<Long> tripIds) {}

  private TripLegs tripLegs(List<TripStage> stages, List<Trip> stageless) {
    List<StagePlan> legs = new ArrayList<>(tripPlans.stagePlans(stages));
    List<Long> tripIds = new ArrayList<>();
    for (TripStage stage : stages) {
      tripIds.add(stage.getTrip().getId());
    }
    legs.addAll(tripPlans.tripPlans(stageless));
    for (Trip trip : stageless) {
      tripIds.add(trip.getId());
    }
    return new TripLegs(legs, tripIds);
  }

  /** One entry per plan: the plan's id is the ride's, or the preview's for a preview. */
  private static void indexRides(
      Map<CellKey, Set<ObjectRef>> index, ChangeType type, List<RidePlan> plans) {
    for (RidePlan plan : plans) {
      Set<CellKey> keys = new HashSet<>();
      if (plan.departure() != null) {
        keys.add(plan.departure().cell());
      }
      for (LegInput leg : plan.legs()) {
        legCells(keys, leg);
      }
      WeatherObjectIndex.add(index, new ObjectRef(type, plan.rideId()), keys);
    }
  }

  private static void indexTrips(Map<CellKey, Set<ObjectRef>> index, TripLegs legs) {
    for (int i = 0; i < legs.plans().size(); i++) {
      Set<CellKey> keys = new HashSet<>();
      legCells(keys, legs.plans().get(i).leg());
      WeatherObjectIndex.add(index, new ObjectRef(ChangeType.TRIP, legs.tripIds().get(i)), keys);
    }
  }

  private static void legCells(Set<CellKey> keys, LegInput leg) {
    if (leg.samples() == null) {
      return;
    }
    for (RouteSamples.Sample sample : leg.samples().samples()) {
      keys.add(sample.cell());
    }
  }

  /**
   * The cell of one point at one instant (docs/LEDGER_*.md API-232). Public for the tests, without
   * the guard of {@link #requestPoint}.
   */
  public void planPoint(CellKey key, Instant at, Instant now) {
    upsert(Map.of(key, at), now, true);
  }

  /**
   * Asks for a point's cell when {@code GET …/weather/departure} reads it missing or stale, then
   * wakes the fetch worker: the form reads again within half a minute, sooner than the worker's
   * next tick (docs/LEDGER_*.md API-239). Whatever the plan; the read is already capped by {@code
   * DepartureWeatherGuard}. Never fails; nothing when the fetch worker is off.
   */
  public void requestPoint(CellKey key, Instant at) {
    if (!fetchWorker.isEnabled()) {
      return;
    }
    try {
      planPoint(key, at, Instant.now());
    } catch (Exception e) {
      LOG.warnf(e, "Weather demand of a point failed");
      return;
    }
    fetchWake.wakeAfterCommit();
  }

  private Map<CellKey, Instant> previewDemand(long previewId, Instant now) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    return gpxPreviewRepository
        .findForWeather(previewId, now, until)
        .map(row -> demand(List.of(plans.plan(row)), List.of(), now))
        .orElse(Map.of());
  }

  private Map<CellKey, Instant> demand(Instant now, Map<CellKey, Set<ObjectRef>> index) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    List<Ride> rides = rideRepository.findForWeather(now, until);
    TripLegs legs =
        tripLegs(
            tripStageRepository.findForWeather(now, until),
            tripRepository.findStagelessForWeather(now, until));
    List<RidePlan> ridePlans = plans.plans(rides);
    // Beside the demand, which stays merged per cell: the same cells, by object
    indexRides(index, ChangeType.RIDE, ridePlans);
    indexTrips(index, legs);
    return demand(ridePlans, legs.plans(), now);
  }

  /**
   * Cell → nearest passage <b>still ahead</b>. A passage already behind us — a group timed before
   * the ride's own departure, the stretch a group under way has ridden — counts only when the cell
   * has none ahead, and then as {@code now}: the worker fetches only cells needed ahead ({@code
   * WeatherCellRepository#findDueIdsSkipLocked}), so such a cell keeps what it holds. Taking the
   * minimum of every passage instead let the past one win, and a ride under way lost the forecast
   * of the groups still to come over the same cells (docs/LEDGER_*.md API-170).
   */
  static Map<CellKey, Instant> demand(List<RidePlan> plans, Instant now) {
    return demand(plans, List.of(), now);
  }

  /** The same, with the legs of trip stages on top of the rides. */
  static Map<CellKey, Instant> demand(List<RidePlan> plans, List<StagePlan> stages, Instant now) {
    Map<CellKey, Instant> ahead = new HashMap<>();
    Set<CellKey> behind = new HashSet<>();
    for (RidePlan plan : plans) {
      if (plan.departure() != null) {
        CellKey cell = plan.departure().cell();
        // The meeting point is read at the ride's time and at each group's start (API-169).
        need(ahead, behind, cell, plan.departureTime(), now);
        for (LegInput leg : plan.legs()) {
          need(ahead, behind, cell, leg.start(), now);
        }
      }
      for (LegInput leg : plan.legs()) {
        need(ahead, behind, leg, now);
      }
    }
    for (StagePlan stage : stages) {
      need(ahead, behind, stage.leg(), now);
    }
    for (CellKey cell : behind) {
      ahead.putIfAbsent(cell, now);
    }
    return ahead;
  }

  private static void need(
      Map<CellKey, Instant> ahead, Set<CellKey> behind, LegInput leg, Instant now) {
    if (leg.samples() == null) {
      return;
    }
    for (RouteSamples.Sample sample : leg.samples().samples()) {
      Instant passage =
          RideWeatherCalculator.passage(leg.start(), sample.distance(), leg.speed().kmh());
      need(ahead, behind, sample.cell(), passage, now);
    }
  }

  private static void need(
      Map<CellKey, Instant> ahead,
      Set<CellKey> behind,
      CellKey cell,
      Instant passage,
      Instant now) {
    if (passage.isBefore(now)) {
      behind.add(cell);
      return;
    }
    ahead.merge(cell, passage, (a, b) -> a.isBefore(b) ? a : b);
  }
}

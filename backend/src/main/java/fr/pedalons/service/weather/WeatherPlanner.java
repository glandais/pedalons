package fr.pedalons.service.weather;

import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.domain.weather.WeatherNeed;
import fr.pedalons.repository.gpx.GpxPreviewRepository;
import fr.pedalons.repository.gpx.PreviewWeatherRow;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.trip.TripStageRepository;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherNeedRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.weather.RideWeatherCalculator.LegInput;
import fr.pedalons.service.weather.RideWeatherPlans.RidePlan;
import fr.pedalons.service.weather.TripWeatherPlans.StagePlan;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.BinaryOperator;
import java.util.function.Function;
import java.util.stream.Gatherers;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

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
 * <p>It also stores what each ride, stage and trip without stage needs — its cells and its window —
 * for the list to choose the same model as the page (docs/LEDGER_*.md API-344): each row in its own
 * transaction, apart from the cells, and nothing for the previews.
 *
 * <p>Across all domains: the cache is global (see {@code fr.pedalons.domain.weather}).
 */
@ApplicationScoped
public class WeatherPlanner {

  private static final Logger LOG = Logger.getLogger(WeatherPlanner.class);

  /** Dated previews read in one pass, the soonest first. */
  static final int MAX_PREVIEWS_PER_PASS = 500;

  /**
   * Rides, stages or trips read in one transaction, and needs compared in one. Hibernate checks
   * every managed entity before each query, and a batch makes one query per route missing from the
   * sample cache: the cost grows with the square of this number (docs/LEDGER_*.md API-315).
   */
  static final int BATCH_SIZE = 100;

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
  @Inject WeatherNeedRepository needRepository;
  @Inject ContentChanges contentChanges;

  /** What one ride, stage or trip without stage reads, and the object to announce it under. */
  private record Need(ObjectRef ref, Set<CellKey> keys, Instant from, Instant to) {}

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
   * <p>The demand is read by batches of {@value #BATCH_SIZE} objects, each in its own transaction:
   * a batch that fails is logged and left out, and costs the others nothing. The pass is then
   * incomplete — it does not know all the demand — so it only completes the index, and writes its
   * cells as an object planned alone does ({@link #upsertBeside}): a cell shared with the lost
   * batch keeps its nearer passage and its rank (docs/LEDGER_*.md API-315).
   *
   * <p>Each cell is then upserted in its own transaction: the planner never holds a {@code
   * weather_cells} row lock while it waits for another. One pass holding them all to the end, in {@code HashMap} order, closed a cycle with the fetch worker's store
   * transaction — which locks the same rows, in its own order, until it commits — and PostgreSQL
   * aborted one side: the worker's, the provider's answer was thrown away and the batch put into
   * backoff. The same between the two planners of a rolling deploy. Each upsert is idempotent, so a
   * pass cut short loses nothing the next tick does not write again (docs/LEDGER_*.md API-100).
   */
  public int plan(Instant now) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    WindowIds ids =
        QuarkusTransaction.requiringNew()
            .call(() ->
                new WindowIds(
                    rideRepository.findIdsForWeather(now, until),
                    tripStageRepository.findIdsForWeather(now, until),
                    tripRepository.findStagelessIdsForWeather(now, until)));
    Batch all = Batch.empty();
    // No short circuit: a kind that lost a batch does not cost the next one its own.
    boolean complete =
        readBatches(
            all,
            "rides",
            ids.rides(),
            batch -> readRides(rideRepository.findForWeather(batch, now, until), now),
            now);
    complete &=
        readBatches(
            all,
            "trip stages",
            ids.stages(),
            batch ->
                readTrips(
                    tripLegs(tripStageRepository.findForWeather(batch, now, until), List.of()),
                    now),
            now);
    complete &=
        readBatches(
            all,
            "trips without stages",
            ids.stagelessTrips(),
            batch ->
                readTrips(
                    tripLegs(List.of(), tripRepository.findStagelessForWeather(batch, now, until)),
                    now),
            now);
    Map<CellKey, Instant> demand = all.demand();
    Map<CellKey, Set<ObjectRef>> index = all.index();
    Set<CellKey> teamCells = cellsAhead(demand, now);
    // One upsert for both: written one after the other, the previews' passage replaced the rides'
    // on a cell they share, and a ride leaving tomorrow was refreshed at the pace of a preview
    // dated the day after — every 6 h, while its reader flags it STALE after 2 (docs/LEDGER_*.md
    // API-211).
    previewsDemand(now, index).forEach((cell, need) -> demand.merge(cell, need, nearest(now)));
    if (complete) {
      objectIndex.replaceWith(index);
      demand.forEach((cell, need) -> upsert(cell, need, !teamCells.contains(cell), now));
    } else {
      objectIndex.completeWith(index);
      demand.forEach((cell, need) -> upsertBeside(cell, need, !teamCells.contains(cell), now));
    }
    writeNeeds(all.needs(), now);
    return demand.size();
  }

  /** What a pass has to read, by id: the batches are cut in these lists, not by an offset. */
  private record WindowIds(List<Long> rides, List<Long> stages, List<Long> stagelessTrips) {}

  /** What was read of some objects: the demand by cell, the same by object, and their needs. */
  private record Batch(
      Map<CellKey, Instant> demand, Map<CellKey, Set<ObjectRef>> index, Map<Long, Need> needs) {

    static Batch empty() {
      return new Batch(new HashMap<>(), WeatherObjectIndex.newBuilder(), new LinkedHashMap<>());
    }

    void add(Batch other, Instant now) {
      other.demand.forEach((cell, need) -> demand.merge(cell, need, nearest(now)));
      WeatherObjectIndex.merge(index, other.index);
      needs.putAll(other.needs);
    }
  }

  /**
   * Reads objects by batches, each in its own transaction, and adds each one to {@code all} once
   * read in full. Never throws.
   *
   * @return whether every batch was read
   */
  private static boolean readBatches(
      Batch all, String kind, List<Long> ids, Function<List<Long>, Batch> read, Instant now) {
    boolean complete = true;
    for (List<Long> batch : batches(ids)) {
      try {
        all.add(QuarkusTransaction.requiringNew().call(() -> read.apply(batch)), now);
      } catch (Exception e) {
        LOG.errorf(
            e,
            "Weather planning of %d %s failed, ids %d to %d",
            batch.size(),
            kind,
            batch.getFirst(),
            batch.getLast());
        complete = false;
      }
    }
    return complete;
  }

  private static List<List<Long>> batches(Collection<Long> ids) {
    return ids.stream().gather(Gatherers.windowFixed(BATCH_SIZE)).toList();
  }

  private Batch readRides(List<Ride> rides, Instant now) {
    List<RidePlan> ridePlans = plans.plans(rides);
    Batch batch =
        new Batch(
            demand(ridePlans, List.of(), now),
            WeatherObjectIndex.newBuilder(),
            new LinkedHashMap<>());
    // Beside the demand, which stays merged per cell: the same cells, by object
    indexRides(batch.index(), ChangeType.RIDE, ridePlans);
    addRideNeeds(batch.needs(), ridePlans);
    return batch;
  }

  private static Batch readTrips(TripLegs legs, Instant now) {
    Batch batch =
        new Batch(
            demand(List.of(), legs.plans(), now),
            WeatherObjectIndex.newBuilder(),
            new LinkedHashMap<>());
    indexTrips(batch.index(), legs);
    addTripNeeds(batch.needs(), legs);
    return batch;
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

  /**
   * The cells a ride or a trip still has a passage ahead on. One only behind them, which the worker
   * would not fetch for them, does not give its rank to a preview sharing it.
   */
  private static Set<CellKey> cellsAhead(Map<CellKey, Instant> demand, Instant now) {
    Set<CellKey> ahead = new HashSet<>();
    demand.forEach((cell, need) -> {
      if (need.isAfter(now)) {
        ahead.add(cell);
      }
    });
    return ahead;
  }

  /**
   * Writes the demand of one object planned alone. It knows nothing of the rides and the previews
   * over the same cells, so what a recent planning pass wrote for a passage still ahead stays: a
   * nearer passage (docs/LEDGER_*.md API-211), and the rank of a cell a ride or a trip wants, which
   * a preview must not take away until the next pass (docs/LEDGER_*.md API-154). A full pass knows
   * all the demand and writes it as it is.
   *
   * @param preview whether the object is a GPX preview
   */
  private void upsertAlone(Map<CellKey, Instant> demand, boolean preview, Instant now) {
    demand.forEach((key, need) -> upsertBeside(key, need, preview, now));
  }

  /**
   * Writes the demand of one cell by a writer that does not know all of it: an object planned alone
   * ({@link #upsertAlone}), or a pass that lost a batch.
   */
  private void upsertBeside(CellKey key, Instant need, boolean previewOnly, Instant now) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          WeatherCell recent = recentlyDemanded(key, now);
          if (recent == null) {
            write(key, need, previewOnly, now);
          } else {
            write(
                key,
                nearest(now).apply(need, recent.getNearestNeedAt()),
                previewOnly && recent.isPreviewOnly(),
                now);
          }
        });
  }

  private void upsert(CellKey key, Instant need, boolean previewOnly, Instant now) {
    QuarkusTransaction.requiringNew().run(() -> write(key, need, previewOnly, now));
  }

  private void write(CellKey key, Instant need, boolean previewOnly, Instant now) {
    cellRepository.upsertDemand(
        key.latIdx(),
        key.lonIdx(),
        key.eleBand(),
        key.centerLat(),
        key.centerLon(),
        need,
        previewOnly,
        WeatherRefreshPolicy.ttl(need, now),
        now);
  }

  /**
   * The cell, when a planning pass of the last {@code WeatherFetchWorker#DEMAND_FRESHNESS} asked
   * for it and its passage is still ahead; else null.
   */
  private @Nullable WeatherCell recentlyDemanded(CellKey key, Instant now) {
    WeatherCell cell = cellRepository.findByKey(key.latIdx(), key.lonIdx(), key.eleBand());
    if (cell == null
        || cell.getNearestNeedAt() == null
        || !cell.getNearestNeedAt().isAfter(now)
        || cell.getLastDemandAt().isBefore(now.minus(WeatherFetchWorker.DEMAND_FRESHNESS))) {
      return null;
    }
    return cell;
  }

  /**
   * The cells of one GPX preview, now (docs/LEDGER_*.md API-153). Public for the tests, without the
   * guard of {@link #requestPreview}; 0 when the preview is not dated within the window.
   */
  public int planPreview(long previewId, Instant now) {
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> previewDemand(previewId, now));
    objectIndex.add(new ObjectRef(ChangeType.PREVIEW, previewId), demand.keySet());
    upsertAlone(demand, true, now);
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
    Map<Long, Need> needs = new LinkedHashMap<>();
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> rideDemand(rideId, now, needs));
    objectIndex.add(new ObjectRef(ChangeType.RIDE, rideId), demand.keySet());
    upsertAlone(demand, false, now);
    writeNeeds(needs, now);
    return demand.size();
  }

  /**
   * The cells of one trip, now: its live stages, or its own leg when it has none (docs/LEDGER_*.md
   * API-240). Public for the tests, without the guard of {@link #requestTrip}.
   */
  public int planTrip(long tripId, Instant now) {
    Map<Long, Need> needs = new LinkedHashMap<>();
    Map<CellKey, Instant> demand =
        QuarkusTransaction.requiringNew().call(() -> tripDemand(tripId, now, needs));
    objectIndex.add(new ObjectRef(ChangeType.TRIP, tripId), demand.keySet());
    upsertAlone(demand, false, now);
    writeNeeds(needs, now);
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

  private Map<CellKey, Instant> rideDemand(long rideId, Instant now, Map<Long, Need> needs) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    return rideRepository
        .findForWeather(rideId, now, until)
        .map(ride -> {
          RidePlan plan = plans.plan(ride);
          addRideNeeds(needs, List.of(plan));
          return demand(List.of(plan), List.of(), now);
        })
        .orElse(Map.of());
  }

  private Map<CellKey, Instant> tripDemand(long tripId, Instant now, Map<Long, Need> needs) {
    Instant until = now.plus(RideWeatherCalculator.HORIZON);
    TripLegs legs =
        tripLegs(
            tripStageRepository.findForWeather(tripId, now, until),
            tripRepository.findStagelessForWeather(tripId, now, until));
    addTripNeeds(needs, legs);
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
    upsertAlone(Map.of(key, at), false, now);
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

  private static void addRideNeeds(Map<Long, Need> needs, List<RidePlan> ridePlans) {
    for (RidePlan plan : ridePlans) {
      if (plan.departure() == null) {
        continue;
      }
      Set<CellKey> keys = new HashSet<>();
      keys.add(plan.departure().cell());
      for (LegInput leg : plan.legs()) {
        legCells(keys, leg);
      }
      needs.put(
          plan.rideId(),
          new Need(
              new ObjectRef(ChangeType.RIDE, plan.rideId()),
              keys,
              plan.earliest(),
              plan.lastArrival()));
    }
  }

  private static void addTripNeeds(Map<Long, Need> needs, TripLegs legs) {
    for (int i = 0; i < legs.plans().size(); i++) {
      StagePlan stage = legs.plans().get(i);
      Set<CellKey> keys = new HashSet<>();
      legCells(keys, stage.leg());
      if (keys.isEmpty()) {
        continue;
      }
      long tripId = legs.tripIds().get(i);
      Long stageId = stage.stageId();
      needs.put(
          stageId == null ? tripId : stageId,
          new Need(
              new ObjectRef(ChangeType.TRIP, tripId),
              keys,
              stage.leg().start(),
              stage.leg().arrival()));
    }
  }

  /** A need with its cells resolved, ascending. */
  private record ResolvedNeed(List<Long> cellIds, Instant from, Instant to) {}

  /**
   * Stores the needs that changed, once their cells exist, by batches of {@value #BATCH_SIZE}: one
   * that fails costs the others nothing. Never fails: the next pass writes the same thing.
   */
  private void writeNeeds(Map<Long, Need> needs, Instant now) {
    // Across the batches: a trip whose stages fall in two of them is announced once.
    Set<ObjectRef> announced = new HashSet<>();
    for (List<Long> owners : batches(needs.keySet())) {
      Map<Long, Need> batch = new LinkedHashMap<>();
      for (Long owner : owners) {
        batch.put(owner, Objects.requireNonNull(needs.get(owner)));
      }
      writeNeedsBatch(batch, announced, now);
    }
  }

  /**
   * One query for the cells, one for the stored needs, then one transaction per changed row — never
   * one holding several locks. Then announces those Météo-France covers already: nothing will be
   * fetched for them, and their clients would stay on ECMWF. Never fails.
   */
  private void writeNeedsBatch(Map<Long, Need> needs, Set<ObjectRef> announced, Instant now) {
    try {
      Map<Long, ResolvedNeed> changed =
          QuarkusTransaction.requiringNew().call(() -> changedNeeds(needs));
      Set<Long> written = new HashSet<>();
      changed.forEach((owner, need) -> {
        int rows =
            QuarkusTransaction.requiringNew()
                .call(() ->
                    needRepository.upsertIfChanged(
                        owner, need.cellIds(), need.from(), need.to(), now));
        if (rows > 0) {
          written.add(owner);
        }
      });
      if (written.isEmpty()) {
        return;
      }
      Set<Long> covered =
          QuarkusTransaction.requiringNew().call(() -> needRepository.findCovered(written, now));
      Set<ObjectRef> objects = new HashSet<>();
      for (Long owner : covered) {
        objects.add(Objects.requireNonNull(needs.get(owner)).ref());
      }
      for (ObjectRef ref : objects) {
        if (announced.contains(ref)) {
          continue;
        }
        QuarkusTransaction.requiringNew()
            .run(() -> contentChanges.emit(ref.type(), ref.id(), ChangeNature.WEATHER));
        announced.add(ref);
      }
    } catch (RuntimeException e) {
      LOG.warnf(e, "Weather: storing %d need(s) failed", needs.size());
    }
  }

  /** The needs that differ from the stored ones; one with a cell not created yet is left out. */
  private Map<Long, ResolvedNeed> changedNeeds(Map<Long, Need> needs) {
    Set<Integer> lats = new HashSet<>();
    Set<Integer> lons = new HashSet<>();
    for (Need need : needs.values()) {
      for (CellKey key : need.keys()) {
        lats.add(key.latIdx());
        lons.add(key.lonIdx());
      }
    }
    Map<CellKey, Long> cellIds = new HashMap<>();
    for (WeatherCell cell : cellRepository.findByIndexes(lats, lons)) {
      cellIds.put(new CellKey(cell.getLatIdx(), cell.getLonIdx(), cell.getEleBand()), cell.getId());
    }
    Map<Long, WeatherNeed> stored = new HashMap<>();
    for (WeatherNeed need : needRepository.list("ownerId in ?1", needs.keySet())) {
      stored.put(need.getOwnerId(), need);
    }
    Map<Long, ResolvedNeed> changed = new LinkedHashMap<>();
    needs.forEach((owner, need) -> {
      if (!cellIds.keySet().containsAll(need.keys())) {
        return;
      }
      List<Long> ids = need.keys().stream().map(cellIds::get).sorted().toList();
      // To the microsecond, as the column stores them.
      Instant from = need.from().truncatedTo(ChronoUnit.MICROS);
      Instant to = need.to().truncatedTo(ChronoUnit.MICROS);
      WeatherNeed old = stored.get(owner);
      if (old == null
          || !old.getCellIds().equals(ids)
          || !old.getFromTime().equals(from)
          || !old.getToTime().equals(to)) {
        changed.put(owner, new ResolvedNeed(ids, from, to));
      }
    });
    return changed;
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

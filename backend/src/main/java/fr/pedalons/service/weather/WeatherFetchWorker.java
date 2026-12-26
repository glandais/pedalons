package fr.pedalons.service.weather;

import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.domain.weather.WeatherDaily;
import fr.pedalons.domain.weather.WeatherHourly;
import fr.pedalons.domain.weather.WeatherHourlyMeteofrance;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoCircuitBreaker;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoException;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoForecast;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway.Location;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoMetrics;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherDailyRepository;
import fr.pedalons.repository.weather.WeatherHourlyMeteofranceRepository;
import fr.pedalons.repository.weather.WeatherHourlyRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.context.control.ActivateRequestContext;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Refreshes the due weather cells from Open-Meteo — the only code that calls the provider.
 *
 * <p>Every minute, in rounds of up to {@value #BATCH} cells, those of the rides and trips before those
 * only GPX previews want, nearest passage first — only the cells a planning pass of the last {@link #DEMAND_FRESHNESS} asked for, for a passage still ahead:
 *
 * <ol>
 *   <li><b>claim</b>, in its own transaction ({@code QuarkusTransaction.requiringNew()}, as {@code
 *       NotificationDispatchService}): {@code FOR UPDATE SKIP LOCKED}, then a lease ({@code
 *       claimed_until}) so the provider call runs with no transaction and no row lock open, and a
 *       second backend of a rolling deploy skips these cells;
 *   <li><b>fetch</b>, up to four requests per round — cells with an elevation band and cells without
 *       go in separate requests, since {@code elevation} is all or nothing, and so do cells asking
 *       for Météo-France (a passage within {@link #METEOFRANCE_REACH}) and those asking for ECMWF
 *       alone, which costs half;
 *   <li><b>store</b>, in a new transaction: forecast rows upserted, cell marked fetched, its next
 *       refresh set by {@link WeatherRefreshPolicy}.
 * </ol>
 *
 * <p>A failure never deletes anything — the cache is served {@code STALE} meanwhile. It is written
 * on the cells as a backoff of {@code min(5 min · 2^attempts, 1 h)}, the next full hour for a 429,
 * and fed to the in-memory breaker, which stops the rounds for ten minutes after three failures in
 * a row or a 429. The budgets of the breaker cap the calls: per UTC day, per hour, and per sliding
 * minute — Open-Meteo bills each location as one call or two ({@link OpenMeteoGateway#weight}) and
 * refuses more than 600 a minute on the free plan, which a backlog of {@value #MAX_ROUNDS} rounds would otherwise exceed.
 */
@ApplicationScoped
public class WeatherFetchWorker {

  private static final Logger LOG = Logger.getLogger(WeatherFetchWorker.class);

  /** Locations per request. */
  static final int BATCH = 100;

  /** Rounds per tick: a backlog drains within minutes, without one tick monopolising a thread. */
  static final int MAX_ROUNDS = 10;

  /**
   * How recently the planner (every 5 min) must have asked for a cell for it to be fetched: four of
   * its periods, so a slow or failed tick does not starve the cache, while a cell nobody plans any
   * more stops being refreshed within minutes rather than at the nightly purge.
   */
  static final Duration DEMAND_FRESHNESS = Duration.ofMinutes(20);

  /**
   * How far ahead a passage may be for Météo-France to be asked about: its longest run is 102 h.
   */
  static final Duration METEOFRANCE_REACH = Duration.ofDays(5);

  /** Longer than four requests at their 15 s read timeout plus the writes. */
  static final Duration LEASE = Duration.ofMinutes(5);

  @Inject OpenMeteoGateway gateway;
  @Inject OpenMeteoCircuitBreaker breaker;
  @Inject OpenMeteoMetrics metrics;
  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherHourlyRepository hourlyRepository;
  @Inject WeatherHourlyMeteofranceRepository meteofranceRepository;
  @Inject WeatherDailyRepository dailyRepository;
  @Inject WeatherObjectIndex objectIndex;
  @Inject ContentChanges contentChanges;

  /**
   * A claimed cell, detached from the claiming transaction.
   *
   * @param meteofrance whether Météo-France is asked for too; settled at the claim, since a cell
   *     whose passage crosses {@link #METEOFRANCE_REACH} between the grouping of the requests and
   *     the call would otherwise make a mixed request, refused as a whole
   */
  record Claimed(
      long id,
      double latitude,
      double longitude,
      @Nullable Integer eleBand,
      @Nullable Instant need,
      boolean meteofrance) {

    /** The cell's key, from its centre (the grid's own rounding gives the same indexes back). */
    CellKey key() {
      return new CellKey(CellKey.index(latitude), CellKey.index(longitude), eleBand);
    }
  }

  public boolean isEnabled() {
    return gateway.isEnabled();
  }

  @Scheduled(every = "1m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    drain();
  }

  /** One drain at a time in this JVM, shared by the tick and the wake-ups. */
  private final AtomicBoolean running = new AtomicBoolean();

  /** A drain was asked for while another one ran: the running one goes round again. */
  private final AtomicBoolean pending = new AtomicBoolean();

  /**
   * Refreshes the due cells, alone in this JVM: the tick and {@link WeatherFetchWake} both come
   * here. The breaker's budget is read ({@code remainingBudget}) then spent ({@code recordCalls})
   * in two steps, so two rounds at once could each take a full batch past the per-minute budget.
   * A call made while a drain runs only flags {@code pending}; the running one goes round once
   * more, so a cell asked for right after its last empty pass is not left to the next tick
   * (docs/LEDGER_*.md API-239, as {@code ElevationRefreshWorker#drain}). Activates a request
   * context: the wake-up thread has none. Never throws.
   */
  @ActivateRequestContext
  public void drain() {
    if (!gateway.isEnabled()) {
      return;
    }
    pending.set(true);
    while (pending.get() && running.compareAndSet(false, true)) {
      try {
        pending.set(false);
        int fetched = fetchDue();
        if (fetched > 0) {
          LOG.debugf("Weather: %d cell(s) refreshed", fetched);
        }
      } catch (Exception e) {
        LOG.error("Weather refresh failed", e);
      } finally {
        running.set(false);
      }
    }
  }

  /**
   * Refreshes due cells until none is left, the breaker opens, the budget runs out or {@value
   * #MAX_ROUNDS} rounds have run. Public for the tests (scheduler off, gateway mocked); everything
   * else goes through {@link #drain()}. No {@code @Transactional}: each step opens its own.
   *
   * @return how many cells were stored
   */
  public int fetchDue() {
    int stored = 0;
    // The cells stored over every round: one WEATHER signal per object for the whole drain
    Set<CellKey> storedKeys = new LinkedHashSet<>();
    for (int round = 0; round < MAX_ROUNDS; round++) {
      Instant now = Instant.now();
      if (!breaker.isClosed(now)) {
        break;
      }
      // A location may weigh two calls: claim no more than the budget can pay for.
      int affordable = breaker.remainingBudget(now) / OpenMeteoGateway.MAX_WEIGHT;
      if (affordable <= 0) {
        if (breaker.isDailyBudgetSpent(now)) {
          LOG.warn("Weather: daily Open-Meteo call budget spent, refresh paused until 00:00 UTC");
        } else {
          LOG.debug("Weather: per-minute or hourly Open-Meteo budget reached, next tick resumes");
        }
        break;
      }
      List<Claimed> claimed = claim(Math.min(BATCH, affordable), now);
      if (claimed.isEmpty()) {
        break;
      }
      // One request per (elevation, Météo-France) pair: both are all or nothing in a request.
      Map<List<Boolean>, List<Claimed>> requests = new LinkedHashMap<>();
      for (Claimed cell : claimed) {
        requests
            .computeIfAbsent(
                List.of(cell.eleBand() != null, cell.meteofrance()), k -> new ArrayList<>())
            .add(cell);
      }
      for (List<Claimed> request : requests.values()) {
        stored += fetchAndStore(request, storedKeys);
      }
      if (claimed.size() < BATCH || !breaker.isClosed(Instant.now())) {
        break;
      }
    }
    announceWeather(storedKeys);
    return stored;
  }

  /**
   * Tells the clients (docs/LEDGER_*.md API-243) that the weather of the rides, trips and previews
   * served by the stored cells arrived: once per object, whatever the number of its cells, each in
   * a transaction of its own, after the storage committed. The index is this JVM's own and
   * approximate ({@link WeatherObjectIndex}); a failure here never fails a fetch.
   */
  private void announceWeather(Set<CellKey> storedKeys) {
    if (storedKeys.isEmpty()) {
      return;
    }
    Set<ObjectRef> objects = new LinkedHashSet<>();
    for (CellKey key : storedKeys) {
      objects.addAll(objectIndex.objectsAt(key));
    }
    for (ObjectRef ref : objects) {
      try {
        QuarkusTransaction.requiringNew()
            .run(() -> contentChanges.emit(ref.type(), ref.id(), ChangeNature.WEATHER));
      } catch (RuntimeException e) {
        LOG.warnf(e, "Weather: announcing %s %d failed", ref.type(), ref.id());
      }
    }
  }

  List<Claimed> claim(int limit, Instant now) {
    return QuarkusTransaction.requiringNew()
        .call(() -> {
          List<Long> ids =
              cellRepository.findDueIdsSkipLocked(now, now.minus(DEMAND_FRESHNESS), limit);
          if (ids.isEmpty()) {
            return List.<Claimed>of();
          }
          cellRepository.lease(ids, now.plus(LEASE));
          List<Claimed> claimed = new ArrayList<>(ids.size());
          for (WeatherCell cell : cellRepository.list("id in ?1", ids)) {
            Instant need = cell.getNearestNeedAt();
            claimed.add(
                new Claimed(
                    cell.getId(),
                    cell.getLatitude(),
                    cell.getLongitude(),
                    cell.getEleBand(),
                    need,
                    need != null && !need.isAfter(now.plus(METEOFRANCE_REACH))));
          }
          return claimed;
        });
  }

  /** One request for {@code cells}, then their storage. Returns how many were stored. */
  int fetchAndStore(List<Claimed> cells) {
    return fetchAndStore(cells, new LinkedHashSet<>());
  }

  /** As above; the keys of the cells stored are added to {@code storedKeys}. */
  int fetchAndStore(List<Claimed> cells, Set<CellKey> storedKeys) {
    if (cells.isEmpty()) {
      return 0;
    }
    List<Long> ids = cells.stream().map(Claimed::id).toList();
    Instant now = Instant.now();
    if (!breaker.isClosed(now)) {
      QuarkusTransaction.requiringNew().run(() -> cellRepository.release(ids));
      return 0;
    }
    List<Location> locations =
        cells.stream()
            .map(c ->
                new Location(
                    c.latitude(),
                    c.longitude(),
                    c.eleBand() == null ? null : c.eleBand().doubleValue(),
                    c.meteofrance()))
            .toList();
    int calls = locations.stream().mapToInt(l -> OpenMeteoGateway.weight(l.meteofrance())).sum();
    List<OpenMeteoForecast> forecasts;
    long started = System.nanoTime();
    try {
      breaker.recordCalls(calls, now);
      metrics.called(calls);
      forecasts = gateway.forecast(locations);
    } catch (OpenMeteoException e) {
      metrics.answered(
          e.isRateLimited()
              ? OpenMeteoMetrics.Outcome.RATE_LIMITED
              : OpenMeteoMetrics.Outcome.FAILED,
          since(started));
      fail(ids, e.getMessage(), e.isRateLimited());
      return 0;
    } catch (RuntimeException e) {
      metrics.answered(OpenMeteoMetrics.Outcome.FAILED, since(started));
      fail(
          ids,
          e.getClass().getSimpleName() + ": " + OpenMeteoGateway.redact(e.getMessage()),
          false);
      return 0;
    }
    metrics.answered(OpenMeteoMetrics.Outcome.SUCCESS, since(started));
    breaker.recordSuccess();
    try {
      Instant fetchedAt = Instant.now();
      QuarkusTransaction.requiringNew()
          .run(() -> {
            for (int i = 0; i < cells.size(); i++) {
              store(cells.get(i), forecasts.get(i), fetchedAt);
            }
          });
      for (Claimed cell : cells) {
        storedKeys.add(cell.key());
      }
      return cells.size();
    } catch (RuntimeException e) {
      // The provider answered; the database did not take it. Backed off like any failure, but the
      // breaker stays out of it: the provider is fine.
      LOG.errorf(e, "Weather: storing %d cell(s) failed", cells.size());
      QuarkusTransaction.requiringNew()
          .run(() ->
              cellRepository.markFailed(
                  ids,
                  truncate("store: " + e.getClass().getSimpleName()),
                  WeatherRefreshPolicy.BACKOFF_BASE,
                  WeatherRefreshPolicy.BACKOFF_MAX,
                  Instant.now()));
      return 0;
    }
  }

  private static Duration since(long startedNanos) {
    return Duration.ofNanos(System.nanoTime() - startedNanos);
  }

  private void store(Claimed cell, OpenMeteoForecast forecast, Instant fetchedAt) {
    List<WeatherHourly> hours = new ArrayList<>(forecast.hours().size());
    for (OpenMeteoForecast.Hour hour : forecast.hours()) {
      WeatherHourly row = new WeatherHourly();
      row.setCellId(cell.id());
      row.setTime(hour.time());
      row.setTemperature(hour.temperature());
      row.setApparentTemperature(hour.apparentTemperature());
      row.setPrecipitationProbability(hour.precipitationProbability());
      row.setPrecipitation(hour.precipitation());
      row.setWeatherCode(hour.weatherCode());
      row.setWindSpeed(hour.windSpeed());
      row.setWindDirection(hour.windDirection());
      row.setWindGusts(hour.windGusts());
      hours.add(row);
    }
    List<WeatherDaily> days = new ArrayList<>(forecast.days().size());
    for (OpenMeteoForecast.Day day : forecast.days()) {
      WeatherDaily row = new WeatherDaily();
      row.setCellId(cell.id());
      row.setDate(day.date());
      row.setSunrise(day.sunrise());
      row.setSunset(day.sunset());
      days.add(row);
    }
    List<WeatherHourlyMeteofrance> meteofrance =
        new ArrayList<>(forecast.meteofranceHours().size());
    for (OpenMeteoForecast.Hour hour : forecast.meteofranceHours()) {
      WeatherHourlyMeteofrance row = new WeatherHourlyMeteofrance();
      row.setCellId(cell.id());
      row.setTime(hour.time());
      row.setTemperature(hour.temperature());
      row.setApparentTemperature(hour.apparentTemperature());
      row.setPrecipitation(hour.precipitation());
      row.setWeatherCode(hour.weatherCode());
      row.setWindSpeed(hour.windSpeed());
      row.setWindDirection(hour.windDirection());
      row.setWindGusts(hour.windGusts());
      meteofrance.add(row);
    }
    hourlyRepository.upsert(cell.id(), hours);
    // Even with nothing to write: no Météo-France hour of an older run stays ahead of us. Without a
    // new series the hours gone by are kept: a ride under way over a cell now wanted only for next
    // week's would otherwise change model half-way.
    meteofranceRepository.replace(
        cell.id(),
        meteofrance.isEmpty() || hours.isEmpty() ? fetchedAt : hours.getFirst().getTime(),
        meteofrance);
    dailyRepository.upsert(cell.id(), days);
    cellRepository.markFetched(
        cell.id(),
        forecast.elevation(),
        forecast.timezone(),
        fetchedAt,
        fetchedAt.plus(WeatherRefreshPolicy.ttl(cell.need(), fetchedAt)),
        !hours.isEmpty());
  }

  private void fail(List<Long> ids, String message, boolean rateLimited) {
    Instant now = Instant.now();
    String error = truncate(message);
    LOG.warnf("Weather: Open-Meteo request for %d cell(s) failed: %s", ids.size(), error);
    if (rateLimited) {
      breaker.recordRateLimited(now);
      QuarkusTransaction.requiringNew()
          .run(() ->
              cellRepository.markRateLimited(
                  ids, error, WeatherRefreshPolicy.retryAfterRateLimit(now), now));
    } else {
      breaker.recordFailure(now);
      QuarkusTransaction.requiringNew()
          .run(() ->
              cellRepository.markFailed(
                  ids,
                  error,
                  WeatherRefreshPolicy.BACKOFF_BASE,
                  WeatherRefreshPolicy.BACKOFF_MAX,
                  now));
    }
  }

  static String truncate(@Nullable String message) {
    if (message == null) {
      return "";
    }
    return message.length() <= 500 ? message : message.substring(0, 500);
  }
}

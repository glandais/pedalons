package fr.pedalons.service.weather;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doAnswer;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.AbstractBaseTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.domain.weather.WeatherHourly;
import fr.pedalons.domain.weather.WeatherHourlyMeteofrance;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoCircuitBreaker;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoException;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoForecast;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway.Location;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherDailyRepository;
import fr.pedalons.repository.weather.WeatherHourlyMeteofranceRepository;
import fr.pedalons.repository.weather.WeatherHourlyRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.weather.WeatherFetchWorker.Claimed;
import fr.pedalons.service.weather.WeatherObjectIndex.ObjectRef;
import fr.pedalons.util.TestDataCleaner;
import fr.pedalons.util.TestDataService;
import io.micrometer.core.instrument.MeterRegistry;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/**
 * {@link WeatherFetchWorker} against the real cache tables, the provider and its breaker mocked:
 * the claim and its lease, what a success writes (and writes again), and what a failure leaves —
 * never less than there was.
 *
 * <p>Cells are seeded straight through {@link WeatherCellRepository#upsertDemand}, as the planner
 * would: no ride is needed to exercise the worker.
 */
@QuarkusTest
class WeatherFetchWorkerTest extends AbstractBaseTest {

  /** Slack for timestamps written by the worker's own clock. */
  private static final Duration CLOCK = Duration.ofSeconds(30);

  @InjectMock OpenMeteoGateway gateway;
  @InjectMock OpenMeteoCircuitBreaker breaker;

  @InjectSpy ContentChanges contentChanges;
  @Inject WeatherObjectIndex objectIndex;
  @Inject WeatherFetchWorker worker;
  @Inject MeterRegistry registry;
  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherHourlyRepository hourlyRepository;
  @Inject WeatherDailyRepository dailyRepository;
  @Inject WeatherHourlyMeteofranceRepository meteofranceRepository;
  @Inject TestDataService dataService;
  @Inject TestDataCleaner dataCleaner;
  @Inject DomainResolver domainResolver;

  @BeforeEach
  void setUp() {
    dataCleaner.cleanAll();
    Domain domain = dataService.getOrCreateDefaultDomain();
    domainResolver.setDomainForTest(domain);
    when(breaker.isClosed(any())).thenReturn(true);
    when(breaker.remainingBudget(any())).thenReturn(1_000);
    answerWith(location -> WeatherTestFixtures.forecast(location));
  }

  private void answerWith(
      Function<Location, fr.pedalons.infrastructure.openmeteo.OpenMeteoForecast> answer) {
    // doAnswer, not when(...): when() would call forecast() on a mock a test may have stubbed to
    // throw, and that throw would escape here.
    doAnswer(
            invocation -> {
              List<Location> locations = invocation.getArgument(0);
              return locations.stream().map(answer).toList();
            })
        .when(gateway)
        .forecast(anyList());
  }

  /** A cell due now, whose nearest passage is {@code need} from now. */
  private CellKey seedDue(double lat, double lon, @Nullable Double elevation, Duration need) {
    return seedDue(lat, lon, elevation, need, false);
  }

  private CellKey seedDue(
      double lat, double lon, @Nullable Double elevation, Duration need, boolean previewOnly) {
    CellKey key = elevation == null ? CellKey.of(lat, lon) : CellKey.of(lat, lon, elevation);
    Instant now = Instant.now().minusSeconds(60);
    QuarkusTransaction.requiringNew()
        .run(() ->
            cellRepository.upsertDemand(
                key.latIdx(),
                key.lonIdx(),
                key.eleBand(),
                key.centerLat(),
                key.centerLon(),
                now.plus(need),
                previewOnly,
                WeatherRefreshPolicy.ttl(now.plus(need), now),
                now));
    return key;
  }

  private List<WeatherCell> cells() {
    return QuarkusTransaction.requiringNew().call(() -> cellRepository.listAll());
  }

  private WeatherCell cell(CellKey key) {
    WeatherCell cell =
        QuarkusTransaction.requiringNew().call(() -> WeatherTestFixtures.cell(cellRepository, key));
    assertNotNull(cell, "cell " + key);
    return cell;
  }

  private long hourRows() {
    return QuarkusTransaction.requiringNew().call(() -> hourlyRepository.count());
  }

  private long dayRows() {
    return QuarkusTransaction.requiringNew().call(() -> dailyRepository.count());
  }

  private void makeAllDue() {
    QuarkusTransaction.requiringNew()
        .run(() -> cellRepository.update("nextRefreshAt = ?1", Instant.now().minusSeconds(1)));
  }

  private static void assertAround(Instant expected, Instant actual) {
    assertTrue(
        Duration.between(expected, actual).abs().compareTo(CLOCK) <= 0,
        "expected about " + expected + ", was " + actual);
  }

  // --- change signal ----------------------------------------------------------------------------

  @Test
  void fetchDue_shouldAnnounceWeatherOnce_perObjectWaitingOnTheStoredCells() {
    CellKey a = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    CellKey b = seedDue(45.86, 4.83, 450.0, Duration.ofHours(3));
    // One ride over both cells, one trip over one of them, one over a cell not fetched here
    objectIndex.add(new ObjectRef(ChangeType.RIDE, 4242L), Set.of(a, b));
    objectIndex.add(new ObjectRef(ChangeType.TRIP, 4343L), Set.of(b));
    objectIndex.add(new ObjectRef(ChangeType.RIDE, 4444L), Set.of(CellKey.of(10.0, 10.0)));

    assertEquals(2, worker.fetchDue());

    verify(contentChanges, times(1)).emit(ChangeType.RIDE, 4242L, ChangeNature.WEATHER);
    verify(contentChanges, times(1)).emit(ChangeType.TRIP, 4343L, ChangeNature.WEATHER);
    verify(contentChanges, never()).emit(ChangeType.RIDE, 4444L, ChangeNature.WEATHER);
  }

  @Test
  void fetchDue_whenTheAnnouncementFails_shouldStillStoreTheCells() {
    CellKey a = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    objectIndex.add(new ObjectRef(ChangeType.RIDE, 4545L), Set.of(a));
    doThrow(new IllegalStateException("boom"))
        .when(contentChanges)
        .emit(ChangeType.RIDE, 4545L, ChangeNature.WEATHER);

    assertEquals(1, worker.fetchDue());

    assertNotNull(cell(a).getFetchedAt());
  }

  // --- metrics (docs/LEDGER_*.md OPS-104) --------------------------------------------------------

  private double billedCalls() {
    return registry.get("pedalons.open_meteo.calls").counter().count();
  }

  private long requests(String outcome) {
    return registry.get("pedalons.open_meteo.requests").tag("outcome", outcome).timer().count();
  }

  @Test
  void fetchDue_shouldCountTheBilledCalls_notTheRequests() {
    double calls = billedCalls();
    long successes = requests("success");
    // Two places in one request, Météo-France asked for besides ECMWF: two calls each
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    seedDue(45.86, 4.83, null, Duration.ofHours(3));

    assertEquals(2, worker.fetchDue());

    assertEquals(2 * OpenMeteoGateway.weight(true), billedCalls() - calls);
    assertEquals(1, requests("success") - successes);
  }

  @Test
  void fetchDue_onARateLimit_shouldCountItApartFromTheFailures() {
    double calls = billedCalls();
    long rateLimited = requests("rate_limited");
    long failed = requests("failed");
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    doThrow(new OpenMeteoException("429", true)).when(gateway).forecast(anyList());

    worker.fetchDue();

    assertEquals(1, requests("rate_limited") - rateLimited);
    assertEquals(0, requests("failed") - failed);
    // Billed all the same, as the breaker counts it
    assertEquals(OpenMeteoGateway.weight(true), billedCalls() - calls);
  }

  // --- claim ------------------------------------------------------------------------------------

  @Test
  void claim_shouldLeaseTheCells_soASecondWorkerSkipsThemUntilTheLeaseEnds() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    seedDue(45.86, 4.83, null, Duration.ofHours(3));
    seedDue(45.96, 4.83, null, Duration.ofHours(4));

    Instant now = Instant.now();
    List<Claimed> first = worker.claim(10, now);

    assertEquals(3, first.size());
    for (WeatherCell cell : cells()) {
      assertNotNull(cell.getClaimedUntil());
      assertAround(now.plus(WeatherFetchWorker.LEASE), cell.getClaimedUntil());
    }
    // A second backend of a rolling deploy, a second later: nothing for it.
    assertTrue(worker.claim(10, now.plusSeconds(1)).isEmpty());
    // A worker that died leaves its lease to expire: the cells are due again after it.
    assertEquals(3, worker.claim(10, now.plus(WeatherFetchWorker.LEASE).plusSeconds(1)).size());
  }

  @Test
  void claim_shouldTakeTheNearestPassageFirst_withinTheLimit() {
    CellKey far = seedDue(45.76, 4.83, null, Duration.ofDays(3));
    CellKey soon = seedDue(45.86, 4.83, null, Duration.ofHours(2));
    CellKey tomorrow = seedDue(45.96, 4.83, null, Duration.ofDays(1));

    List<Claimed> claimed = worker.claim(2, Instant.now());

    assertEquals(
        Set.of(cell(soon).getId(), cell(tomorrow).getId()),
        claimed.stream().map(Claimed::id).collect(Collectors.toSet()));
    assertNull(cell(far).getClaimedUntil());
  }

  /** docs/LEDGER_*.md API-154: a preview leaving sooner does not go before a team's ride. */
  @Test
  void claim_shouldTakeTheRidesCellsBeforeThePreviewsOnes_whateverTheirPassage() {
    CellKey previewSoon = seedDue(45.76, 4.83, null, Duration.ofHours(1), true);
    CellKey previewLater = seedDue(45.86, 4.83, null, Duration.ofHours(5), true);
    CellKey rideFar = seedDue(45.96, 4.83, null, Duration.ofDays(3));

    assertEquals(
        List.of(cell(rideFar).getId()),
        worker.claim(1, Instant.now()).stream().map(Claimed::id).toList());
    // Then the previews, the nearest passage first
    assertEquals(
        List.of(cell(previewSoon).getId()),
        worker.claim(1, Instant.now()).stream().map(Claimed::id).toList());
    assertNull(cell(previewLater).getClaimedUntil());
  }

  /**
   * A cell the planner last asked for at {@code demandedAt}, for a passage at {@code need}, due
   * since then — what a ride leaves behind once it has gone by, or was deleted, cancelled or moved.
   */
  private CellKey seedOrphan(double lat, double lon, Instant demandedAt, Instant need) {
    CellKey key = CellKey.of(lat, lon);
    QuarkusTransaction.requiringNew()
        .run(() ->
            cellRepository.upsertDemand(
                key.latIdx(),
                key.lonIdx(),
                key.eleBand(),
                key.centerLat(),
                key.centerLon(),
                need,
                false,
                WeatherRefreshPolicy.ttl(need, demandedAt),
                demandedAt));
    return key;
  }

  @Test
  void claim_aCellNoPlanningPassAskedForLately_shouldNotBeClaimed() {
    Instant now = Instant.now();
    // Its ride left the planner's window an hour ago — deleted, cancelled, moved: still a passage
    // ahead on record, but nobody wants it any more.
    CellKey orphan =
        seedOrphan(
            45.76,
            4.83,
            now.minus(WeatherFetchWorker.DEMAND_FRESHNESS).minus(Duration.ofMinutes(1)),
            now.plus(Duration.ofHours(5)));
    CellKey wanted = seedDue(45.86, 4.83, null, Duration.ofHours(2));

    List<Claimed> claimed = worker.claim(10, now);

    assertEquals(List.of(cell(wanted).getId()), claimed.stream().map(Claimed::id).toList());
    assertNull(cell(orphan).getClaimedUntil());
  }

  @Test
  void claim_aCellWhosePassageIsBehindUs_shouldNotBeClaimed_evenAtTheHeadOfTheQueue() {
    Instant now = Instant.now();
    // Planned a minute ago for a ride that has left since: its passage is the nearest of all, so
    // it would come first, every hour, until the nightly purge.
    CellKey gone = seedOrphan(45.76, 4.83, now.minus(Duration.ofMinutes(1)), now.minusSeconds(10));
    CellKey wanted = seedDue(45.86, 4.83, null, Duration.ofDays(3));

    List<Claimed> claimed = worker.claim(1, now);

    assertEquals(List.of(cell(wanted).getId()), claimed.stream().map(Claimed::id).toList());
    assertNull(cell(gone).getClaimedUntil());
  }

  @Test
  void fetchDue_shouldNeverAskForAnOrphanCell() {
    Instant now = Instant.now();
    seedOrphan(45.76, 4.83, now.minus(Duration.ofHours(3)), now.minus(Duration.ofHours(2)));

    assertEquals(0, worker.fetchDue());

    verify(gateway, never()).forecast(anyList());
  }

  @Test
  void claim_shouldLeaveCellsNotDueYet() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    worker.fetchDue();

    assertTrue(worker.claim(10, Instant.now()).isEmpty());
  }

  // --- drain (docs/LEDGER_*.md API-239) ----------------------------------------------------------

  @Test
  void drain_whenTheProviderIsOff_shouldFetchNothing() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    when(gateway.isEnabled()).thenReturn(false);

    worker.drain();

    verify(gateway, never()).forecast(anyList());
    assertNull(cells().getFirst().getFetchedAt());
  }

  @Test
  void drain_askedWhileOneRuns_shouldNotStartASecond_butTheRunningOneGoesRoundAgain()
      throws Exception {
    when(gateway.isEnabled()).thenReturn(true);
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    CountDownLatch inside = new CountDownLatch(1);
    CountDownLatch release = new CountDownLatch(1);
    AtomicInteger calling = new AtomicInteger();
    AtomicInteger mostAtOnce = new AtomicInteger();
    doAnswer(
            invocation -> {
              mostAtOnce.accumulateAndGet(calling.incrementAndGet(), Math::max);
              inside.countDown();
              try {
                assertTrue(release.await(10, TimeUnit.SECONDS));
              } finally {
                calling.decrementAndGet();
              }
              List<Location> locations = invocation.getArgument(0);
              return locations.stream().map(WeatherTestFixtures::forecast).toList();
            })
        .when(gateway)
        .forecast(anyList());

    Thread first = Thread.ofVirtual().start(worker::drain);
    assertTrue(inside.await(10, TimeUnit.SECONDS));
    // Asked for while the first drain waits on the provider, as the form's demand would be
    CellKey late = seedDue(46.76, 4.83, null, Duration.ofHours(2));
    worker.drain();
    release.countDown();
    first.join(Duration.ofSeconds(10));

    assertFalse(first.isAlive());
    assertEquals(1, mostAtOnce.get());
    assertNotNull(cell(late).getFetchedAt());
    verify(gateway, times(2)).forecast(anyList());
  }

  // --- success ----------------------------------------------------------------------------------

  @Test
  void fetchDue_shouldStoreTheForecast_releaseTheLease_andScheduleTheNextRefresh() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));

    Instant before = Instant.now();
    int stored = worker.fetchDue();

    assertEquals(1, stored);
    assertEquals(48, hourRows());
    assertEquals(4, dayRows());
    WeatherCell cell = cell(key);
    assertNotNull(cell.getFetchedAt());
    assertFalse(cell.getFetchedAt().isBefore(before.minus(CLOCK)));
    assertEquals(0, cell.getAttempts());
    assertNull(cell.getLastError());
    assertNull(cell.getClaimedUntil());
    assertEquals("Europe/Paris", cell.getTimezone());
    assertEquals(180.0, cell.getGridElevation());
    // A passage two hours away: refreshed hourly.
    assertAround(cell.getFetchedAt().plus(Duration.ofHours(1)), cell.getNextRefreshAt());
    assertEquals(cell.getFetchedAt(), cell.getModelsFetchedAt());
    // Within Météo-France's reach: two models, two calls.
    verify(breaker).recordCalls(eq(2), any());
    verify(breaker).recordSuccess();
  }

  @Test
  void fetchDue_shouldAskTheCentreOfTheCell_neverTheMeetingPoint() {
    CellKey key = seedDue(45.7578, 4.8320, null, Duration.ofHours(2));
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<Location>> asked = ArgumentCaptor.forClass(List.class);

    worker.fetchDue();

    verify(gateway).forecast(asked.capture());
    Location location = asked.getValue().getFirst();
    assertEquals(key.centerLat(), location.latitude(), 1e-9);
    assertEquals(key.centerLon(), location.longitude(), 1e-9);
    assertNull(location.elevation());
  }

  @Test
  void fetchDue_shouldAskCellsWithAndWithoutElevationInSeparateRequests() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    seedDue(45.86, 4.83, 312.0, Duration.ofHours(2));
    seedDue(45.96, 4.83, 487.0, Duration.ofHours(2));
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<Location>> asked = ArgumentCaptor.forClass(List.class);

    int stored = worker.fetchDue();

    assertEquals(3, stored);
    verify(gateway, times(2)).forecast(asked.capture());
    Map<Boolean, Long> requests =
        asked.getAllValues().stream()
            .collect(
                Collectors.partitioningBy(
                    request -> request.getFirst().elevation() != null, Collectors.counting()));
    assertEquals(1, requests.get(true));
    assertEquals(1, requests.get(false));
    for (List<Location> request : asked.getAllValues()) {
      boolean withElevation = request.getFirst().elevation() != null;
      assertTrue(request.stream().allMatch(l -> (l.elevation() != null) == withElevation));
    }
    // The band, not the point's own altitude, is what the provider is asked about.
    assertTrue(
        asked.getAllValues().stream()
            .flatMap(List::stream)
            .filter(l -> l.elevation() != null)
            .allMatch(l -> l.elevation() == 300.0 || l.elevation() == 500.0));
  }

  @Test
  void fetchDue_twice_shouldRewriteTheRowsNotDuplicateThem() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    Instant start = Instant.now().truncatedTo(ChronoUnit.HOURS).minus(Duration.ofHours(2));
    LocalDate today = LocalDate.now(ZoneOffset.UTC);
    answerWith(location -> WeatherTestFixtures.forecast(location, start, today, 48, 15, 0));
    worker.fetchDue();
    long hours = hourRows();
    long days = dayRows();
    assertEquals(48, hours);

    makeAllDue();
    answerWith(location -> WeatherTestFixtures.forecast(location, start, today, 48, 21, 90));
    int stored = worker.fetchDue();

    assertEquals(1, stored);
    assertEquals(hours, hourRows());
    assertEquals(days, dayRows());
    long cellId = cell(key).getId();
    List<WeatherHourly> rows =
        QuarkusTransaction.requiringNew().call(() -> hourlyRepository.list("cellId = ?1", cellId));
    assertTrue(rows.stream().allMatch(r -> r.getTemperature() == 21 && r.getWindDirection() == 90));
  }

  // --- failure ----------------------------------------------------------------------------------

  @Test
  void fetchDue_whenTheProviderFails_shouldKeepTheForecastAndBackOffFiveMinutes() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    worker.fetchDue();
    Instant firstFetch = cell(key).getFetchedAt();
    long hours = hourRows();
    long days = dayRows();

    makeAllDue();
    doThrow(new OpenMeteoException("Open-Meteo answered 502: Bad Gateway", false))
        .when(gateway)
        .forecast(anyList());
    Instant failedAt = Instant.now();
    int stored = worker.fetchDue();

    assertEquals(0, stored);
    WeatherCell cell = cell(key);
    // Nothing deleted: the reader serves this forecast as STALE meanwhile.
    assertEquals(hours, hourRows());
    assertEquals(days, dayRows());
    assertEquals(firstFetch, cell.getFetchedAt());
    assertEquals(1, cell.getAttempts());
    assertEquals("Open-Meteo answered 502: Bad Gateway", cell.getLastError());
    assertNull(cell.getClaimedUntil());
    assertAround(failedAt.plus(Duration.ofMinutes(5)), cell.getNextRefreshAt());
    verify(breaker).recordFailure(any());
    verify(breaker, never()).recordRateLimited(any());
  }

  @Test
  void backoff_shouldDoubleWithEachFailure_upToAnHour() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    doThrow(new OpenMeteoException("Open-Meteo answered 503", false))
        .when(gateway)
        .forecast(anyList());

    Instant first = Instant.now();
    worker.fetchDue();
    assertAround(first.plus(Duration.ofMinutes(5)), cell(key).getNextRefreshAt());

    makeAllDue();
    Instant second = Instant.now();
    worker.fetchDue();
    assertEquals(2, cell(key).getAttempts());
    assertAround(second.plus(Duration.ofMinutes(10)), cell(key).getNextRefreshAt());

    makeAllDue();
    QuarkusTransaction.requiringNew().run(() -> cellRepository.update("attempts = ?1", 10));
    Instant later = Instant.now();
    worker.fetchDue();
    assertEquals(11, cell(key).getAttempts());
    assertAround(later.plus(Duration.ofHours(1)), cell(key).getNextRefreshAt());
  }

  @Test
  void aSuccessAfterFailures_shouldForgetTheBackoff() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    doThrow(new OpenMeteoException("Open-Meteo answered 503", false))
        .when(gateway)
        .forecast(anyList());
    worker.fetchDue();
    assertEquals(1, cell(key).getAttempts());

    makeAllDue();
    answerWith(location -> WeatherTestFixtures.forecast(location));
    worker.fetchDue();

    WeatherCell cell = cell(key);
    assertEquals(0, cell.getAttempts());
    assertNull(cell.getLastError());
    assertNotNull(cell.getFetchedAt());
  }

  @Test
  void planningDuringABackoff_shouldNotCutItShort() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    doThrow(new OpenMeteoException("Open-Meteo answered 503", false))
        .when(gateway)
        .forecast(anyList());
    worker.fetchDue();
    Instant backoff = cell(key).getNextRefreshAt();

    // The planner's next tick, five minutes on, still wants the cell.
    seedDue(45.76, 4.83, null, Duration.ofHours(2));

    assertEquals(backoff, cell(key).getNextRefreshAt());
    assertEquals(1, cell(key).getAttempts());
  }

  @Test
  void fetchDue_whenRateLimited_shouldKeepTheForecastAndWaitForTheNextFullHour() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    worker.fetchDue();
    long hours = hourRows();

    makeAllDue();
    doThrow(new OpenMeteoException("Open-Meteo rate limit (429): limit exceeded", true))
        .when(gateway)
        .forecast(anyList());
    Instant nextHour = WeatherRefreshPolicy.retryAfterRateLimit(Instant.now());
    worker.fetchDue();

    WeatherCell cell = cell(key);
    assertEquals(hours, hourRows());
    assertNotNull(cell.getFetchedAt());
    assertFalse(cell.getNextRefreshAt().isBefore(nextHour), cell.getNextRefreshAt().toString());
    assertNull(cell.getClaimedUntil());
    verify(breaker).recordRateLimited(any());
    verify(breaker, never()).recordFailure(any());
  }

  @Test
  void fetchDue_anUnexpectedError_shouldBackOffWithARedactedMessage() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    doThrow(
            new IllegalStateException(
                "boom at https://customer-api.open-meteo.com/v1/forecast?apikey=SECRET-KEY"))
        .when(gateway)
        .forecast(anyList());

    worker.fetchDue();

    WeatherCell cell = cell(key);
    assertEquals(1, cell.getAttempts());
    assertNotNull(cell.getLastError());
    assertFalse(cell.getLastError().contains("SECRET-KEY"), cell.getLastError());
    assertTrue(cell.getLastError().startsWith("IllegalStateException"), cell.getLastError());
  }

  @Test
  void fetchDue_beyondMeteofranceReach_shouldAskEcmwfAloneForOneCall() {
    seedDue(45.76, 4.83, null, Duration.ofDays(6));

    assertEquals(1, worker.fetchDue());

    verify(breaker).recordCalls(eq(1), any());
  }

  // --- breaker and budget -----------------------------------------------------------------------

  @Test
  void fetchDue_withTheBreakerOpen_shouldNeitherClaimNorCall() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    when(breaker.isClosed(any())).thenReturn(false);

    assertEquals(0, worker.fetchDue());

    verify(gateway, never()).forecast(anyList());
    WeatherCell cell = cell(key);
    assertNull(cell.getClaimedUntil());
    assertEquals(0, cell.getAttempts());
  }

  @Test
  void fetchDue_whenTheBreakerOpensAfterTheClaim_shouldGiveTheCellsBack() {
    CellKey key = seedDue(45.76, 4.83, null, Duration.ofHours(2));
    // Closed for the round, open by the time the request would go.
    when(breaker.isClosed(any())).thenReturn(true, false);

    assertEquals(0, worker.fetchDue());

    verify(gateway, never()).forecast(anyList());
    WeatherCell cell = cell(key);
    assertNull(cell.getClaimedUntil());
    assertEquals(0, cell.getAttempts(), "released, not counted as a failure");
  }

  @Test
  void fetchDue_withTheBudgetSpent_shouldNotCall() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    when(breaker.remainingBudget(any())).thenReturn(0);

    assertEquals(0, worker.fetchDue());

    verify(gateway, never()).forecast(anyList());
    verify(breaker, never()).recordCalls(anyInt(), any());
  }

  @Test
  void fetchDue_shouldAskNoMoreLocationsThanTheBudgetLeft() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    seedDue(45.86, 4.83, null, Duration.ofHours(3));
    seedDue(45.96, 4.83, null, Duration.ofHours(4));
    // Three calls left pay for one location with two models, not two.
    when(breaker.remainingBudget(any())).thenReturn(3, 0);

    assertEquals(1, worker.fetchDue());

    verify(breaker).recordCalls(eq(2), any());
    assertEquals(2, cells().stream().filter(c -> c.getFetchedAt() == null).count());
  }

  // --- Météo-France (docs/LEDGER_*.md API-344) ---------------------------------------------------

  /** The usual ECMWF answer, with its hours but those of {@code without} as Météo-France's. */
  private static OpenMeteoForecast withMeteofrance(
      Location location, Instant start, int hours, Set<Integer> without) {
    OpenMeteoForecast ecmwf =
        WeatherTestFixtures.forecast(location, start, LocalDate.now(ZoneOffset.UTC), 48, 15, 0);
    List<OpenMeteoForecast.Hour> meteofrance = new ArrayList<>();
    for (int h = 0; h < hours; h++) {
      if (!without.contains(h)) {
        meteofrance.add(ecmwf.hours().get(h));
      }
    }
    return new OpenMeteoForecast(
        ecmwf.latitude(),
        ecmwf.longitude(),
        ecmwf.elevation(),
        ecmwf.timezone(),
        ecmwf.hours(),
        ecmwf.days(),
        meteofrance);
  }

  private Set<Instant> meteofranceTimes() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            meteofranceRepository.listAll().stream()
                .map(WeatherHourlyMeteofrance::getTime)
                .collect(Collectors.toSet()));
  }

  @Test
  void fetchDue_aShorterMeteofranceRunWithAHole_shouldLeaveNoHourOfThePreviousOne() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    Instant start = Instant.now().truncatedTo(ChronoUnit.HOURS).minus(Duration.ofHours(2));
    answerWith(location -> withMeteofrance(location, start, 48, Set.of()));
    worker.fetchDue();
    assertEquals(48, meteofranceTimes().size());

    makeAllDue();
    answerWith(location -> withMeteofrance(location, start, 10, Set.of(0, 4)));
    worker.fetchDue();

    Set<Instant> times = meteofranceTimes();
    assertEquals(8, times.size());
    assertFalse(times.contains(start));
    assertFalse(times.contains(start.plus(Duration.ofHours(4))));
  }

  /** A ride under way over a cell now wanted only for next week keeps its model. */
  @Test
  void fetchDue_withoutMeteofrance_shouldKeepItsHoursGoneByAndDropThoseAhead() {
    seedDue(45.76, 4.83, null, Duration.ofHours(2));
    Instant start = Instant.now().truncatedTo(ChronoUnit.HOURS).minus(Duration.ofHours(2));
    answerWith(location -> withMeteofrance(location, start, 48, Set.of()));
    worker.fetchDue();

    makeAllDue();
    answerWith(WeatherTestFixtures::forecast);
    worker.fetchDue();

    Set<Instant> times = meteofranceTimes();
    assertTrue(times.contains(start));
    assertTrue(times.contains(start.plus(Duration.ofHours(1))));
    Instant now = Instant.now();
    assertTrue(times.stream().noneMatch(t -> t.isAfter(now)), times.toString());
  }

  /** The passage comes within reach between the claim and the call: the request stays uniform. */
  @Test
  void fetchAndStore_shouldAskTheModelsSettledAtTheClaim() {
    Instant now = Instant.now();
    // Its passage: 5 days after 15 s ago.
    seedDue(45.76, 4.83, null, WeatherFetchWorker.METEOFRANCE_REACH.plus(Duration.ofSeconds(45)));
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<Location>> asked = ArgumentCaptor.forClass(List.class);

    List<Claimed> claimed = worker.claim(10, now.minusSeconds(30));
    assertEquals(1, claimed.size());
    assertFalse(claimed.getFirst().meteofrance());
    assertEquals(1, worker.fetchAndStore(claimed));

    verify(gateway).forecast(asked.capture());
    assertFalse(asked.getValue().getFirst().meteofrance());
    verify(breaker).recordCalls(eq(1), any());
  }
}

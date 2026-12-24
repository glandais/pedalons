package fr.pedalons.service.weather;

import static io.restassured.RestAssured.given;
import static org.geolatte.geom.builder.DSL.g;
import static org.geolatte.geom.builder.DSL.point;
import static org.geolatte.geom.crs.CoordinateReferenceSystems.WGS84;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.domain.weather.WeatherNeed;
import fr.pedalons.enums.Visibility;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoCircuitBreaker;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoForecast;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway.Location;
import fr.pedalons.repository.place.PlaceRepository;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.repository.trip.TripRepository;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherNeedRepository;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.change.ChangeType;
import fr.pedalons.service.change.ContentChanges;
import fr.pedalons.util.QueryStats;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Predicate;
import java.util.stream.Collectors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * One model per ride, the same on its page and on its card (docs/LEDGER_*.md API-344): Météo-France
 * at 10 °C when it covers every cell, else ECMWF at 15 °C for all of them.
 */
@QuarkusTest
class WeatherModelChoiceTest extends AbstractResourceTest {

  @InjectMock OpenMeteoGateway gateway;
  @InjectMock OpenMeteoCircuitBreaker breaker;

  @Inject WeatherPlanner planner;
  @Inject WeatherFetchWorker worker;
  @Inject RideWeatherService rideWeatherService;
  @Inject RideWeatherLookup rideWeatherLookup;
  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherNeedRepository needRepository;
  @Inject RideRepository rideRepository;
  @Inject PlaceRepository placeRepository;
  @InjectSpy ContentChanges contentChanges;
  @Inject TripWeatherService tripWeatherService;
  @Inject TripRepository tripRepository;
  @Inject WeatherSeriesLoader seriesLoader;
  @Inject QueryStats queryStats;
  @Inject EntityManager entityManager;

  private Ride ride;
  private Route route;

  /** Which locations Météo-France answers for. */
  private Predicate<Location> meteofranceAnswers = location -> true;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    meteofranceAnswers = location -> true;
    when(breaker.isClosed(any())).thenReturn(true);
    when(breaker.remainingBudget(any())).thenReturn(1_000);
    when(gateway.forecast(anyList()))
        .thenAnswer(invocation -> {
          List<Location> locations = invocation.getArgument(0);
          return locations.stream().map(this::forecast).toList();
        });

    // Tomorrow, 30 km due north from Lyon, meeting point at the start.
    Instant tomorrow = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
    route =
        dataService.createRouteWithTracks(
            team1,
            user1,
            "Vers le nord",
            Visibility.PUBLIC,
            List.of(
                WeatherTestFixtures.northbound(
                    WeatherTestFixtures.LYON_LAT, WeatherTestFixtures.LYON_LON, 30, 170)));
    ride = dataService.createRide(team1, user1, "Sortie", "sortie", tomorrow);
    QuarkusTransaction.requiringNew()
        .run(() -> {
          Place place = new Place(user1, team1, "Bellecour", true, true);
          place.setGeometry(
              point(WGS84, g(WeatherTestFixtures.LYON_LON, WeatherTestFixtures.LYON_LAT)));
          placeRepository.persist(place);
          rideRepository.findById(ride.getId()).setStart(place);
        });
    RideGroup group = dataService.createRideGroup(user1, ride, "Groupe", 0);
    dataService.setRideGroupRoute(group, route);
  }

  /** ECMWF: 15 °C and 80 % of rain, four days. Météo-France: 10 °C, no probability, two days. */
  private OpenMeteoForecast forecast(Location location) {
    Instant start = Instant.now().truncatedTo(ChronoUnit.HOURS).minus(Duration.ofHours(2));
    List<OpenMeteoForecast.Hour> ecmwf = new ArrayList<>();
    List<OpenMeteoForecast.Hour> meteofrance = new ArrayList<>();
    for (int h = 0; h < 96; h++) {
      Instant time = start.plus(Duration.ofHours(h));
      ecmwf.add(new OpenMeteoForecast.Hour(time, 15, 14, 80, 1, 61, 20, 0, 35.0));
      if (h < 48 && location.meteofrance() && meteofranceAnswers.test(location)) {
        meteofrance.add(new OpenMeteoForecast.Hour(time, 10, 9, null, 0, 2, 20, 0, 35.0));
      }
    }
    LocalDate today = LocalDate.now(ZoneOffset.UTC);
    List<OpenMeteoForecast.Day> days = new ArrayList<>();
    for (int d = -1; d < 3; d++) {
      LocalDate date = today.plusDays(d);
      days.add(
          new OpenMeteoForecast.Day(
              date,
              date.atTime(5, 0).toInstant(ZoneOffset.UTC),
              date.atTime(18, 0).toInstant(ZoneOffset.UTC)));
    }
    return new OpenMeteoForecast(
        location.latitude(),
        location.longitude(),
        location.elevation(),
        "Europe/Paris",
        ecmwf,
        days,
        meteofrance);
  }

  private void assertTemperature(double expected) {
    RideWeather weather =
        QuarkusTransaction.requiringNew()
            .call(() -> rideWeatherService.forRide(rideRepository.findById(ride.getId())));
    assertNotNull(weather.departure().conditions());
    assertEquals(expected, weather.departure().conditions().temperature());
    for (WeatherCheckpoint checkpoint : weather.legs().getFirst().checkpoints()) {
      assertNotNull(checkpoint.weather());
      assertEquals(expected, checkpoint.weather().temperature());
    }
    RideWeatherSummary summary = summary();
    assertEquals(expected, summary.temperature());
    // The rain probability is ECMWF's, whatever the model of the rest.
    assertEquals(80, summary.maxPrecipitationProbability());
    assertEquals(80, weather.departure().conditions().precipitationProbability());
  }

  private RideWeatherSummary summary() {
    RideWeatherSummary summary =
        QuarkusTransaction.requiringNew()
            .call(() ->
                rideWeatherLookup.forRides(
                    List.of(rideRepository.findById(ride.getId())), Ride::getDateTime))
            .forRide(ride.getId());
    assertNotNull(summary);
    return summary;
  }

  private List<WeatherNeed> needs() {
    return QuarkusTransaction.requiringNew().call(() -> needRepository.listAll());
  }

  @Test
  void meteofranceEverywhere_shouldServeItToThePageAndTheCard() {
    planner.plan(Instant.now());
    worker.fetchDue();

    assertTemperature(10);
  }

  @Test
  void meteofranceMissingInTheLastCell_shouldServeEcmwfEverywhere_thenSwitchBoth() {
    // The last sample, 30 km north, is the only one past 46° N.
    meteofranceAnswers = location -> location.latitude() < 46;
    planner.plan(Instant.now());
    worker.fetchDue();

    assertTemperature(15);

    meteofranceAnswers = location -> true;
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update weather_cells set next_refresh_at = now() - interval '1 minute'")
                .execute());
    worker.fetchDue();

    assertTemperature(10);
  }

  @Test
  void aCellRefreshedByThePreviousRelease_shouldSendTheRideBackToEcmwf() {
    planner.plan(Instant.now());
    worker.fetchDue();
    QuarkusTransaction.requiringNew()
        .run(() ->
            entityManager
                .createNativeStatement(
                    "update weather_cells set fetched_at = fetched_at + interval '1 second'")
                .execute());

    assertTemperature(15);
  }

  @Test
  void plan_replayed_shouldWriteNoNeedAgain_andAnEditShouldForgetIt() {
    planner.plan(Instant.now());
    List<WeatherNeed> first = needs();
    assertEquals(1, first.size());
    assertEquals(ride.getId(), first.getFirst().getOwnerId());

    planner.plan(Instant.now());

    assertEquals(first.getFirst().getUpdatedAt(), needs().getFirst().getUpdatedAt());
    worker.fetchDue();
    assertFalse(
        QuarkusTransaction.requiringNew()
            .call(() -> needRepository.findCovered(List.of(ride.getId()), Instant.now()))
            .isEmpty());

    QuarkusTransaction.requiringNew()
        .run(() -> contentChanges.emit(ChangeType.RIDE, ride.getId(), ChangeNature.EDITED));

    assertTrue(needs().isEmpty());
    assertTemperature(15);

    // Nothing is due, so no fetch would tell the clients: writing the need again does.
    clearInvocations(contentChanges);
    planner.plan(Instant.now());

    assertTemperature(10);
    verify(contentChanges).emit(ChangeType.RIDE, ride.getId(), ChangeNature.WEATHER);
  }

  @Test
  void theCards_shouldCostOneStatement_withMeteofranceChosen() {
    planner.plan(Instant.now());
    worker.fetchDue();

    long statements =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              List<Ride> rides = List.of(rideRepository.findById(ride.getId()));
              return queryStats.measure(
                  "weather summaries, Météo-France",
                  () -> rideWeatherLookup.forRides(rides, Ride::getDateTime));
            });

    assertEquals(1, statements);
  }

  /** Two stages over the same cells, the second past the end of Météo-France: a model each. */
  @Test
  void stagesOverTheSameCells_shouldEachHaveTheirModel_andTheCardThatOfTheFirst() {
    Instant hour = Instant.now().truncatedTo(ChronoUnit.HOURS);
    Trip trip =
        dataService.createTrip(
            team1, user1, "Voyage", hour.plus(1, ChronoUnit.DAYS), Visibility.PUBLIC);
    for (int day = 0; day < 2; day++) {
      dataService.setTripStageRoute(
          dataService.createTripStage(
              user1, trip, "Jour " + day, day, hour.plus(1 + 2 * day, ChronoUnit.DAYS)),
          route);
    }
    planner.plan(Instant.now());
    worker.fetchDue();

    TripWeather weather =
        QuarkusTransaction.requiringNew()
            .call(() -> tripWeatherService.forTrip(tripRepository.findById(trip.getId())));

    List<Double> expected = List.of(10d, 15d);
    for (int day = 0; day < 2; day++) {
      TripWeather.StageLeg stage = weather.stages().get(day);
      assertNotNull(stage.departure().conditions());
      assertEquals(expected.get(day), stage.departure().conditions().temperature());
      for (WeatherCheckpoint checkpoint : stage.leg().checkpoints()) {
        assertNotNull(checkpoint.weather());
        assertEquals(expected.get(day), checkpoint.weather().temperature());
      }
    }
    float card =
        given()
            .when()
            .get("/api/teams/" + team1Slug + "/publications?type=TRIP")
            .then()
            .statusCode(200)
            .extract()
            .path("publications[0].weather.temperature");
    assertEquals(10f, card);
  }

  /** The rule is written twice, in SQL for the card and in Java for the page: same verdicts. */
  @Test
  void coverage_shouldBeTheSameInSqlAndInJava() {
    planner.plan(Instant.now());
    worker.fetchDue();

    String longer = "update weather_needs set to_time = to_time + interval '5 hours'";
    String oneCell = " = (select max(id) from weather_cells)";
    String hourTwo = " and time = (select from_time + interval '2 hours' from weather_needs)";
    assertCoverage(true);
    assertCoverage(true, longer);
    assertCoverage(
        false, longer, "delete from weather_hourly_meteofrance where cell_id" + oneCell + hourTwo);
    assertCoverage(false, longer, "delete from weather_hourly where cell_id" + oneCell + hourTwo);
    assertCoverage(
        false,
        "delete from weather_hourly_meteofrance where cell_id"
            + oneCell
            + " and time > (select from_time from weather_needs)");
    assertCoverage(false, "update weather_cells set models_fetched_at = null where id" + oneCell);
    assertCoverage(false, "delete from weather_cells where id" + oneCell);
    // A zone with a half-hour offset: hours at :30 UTC.
    assertCoverage(
        true,
        "update weather_hourly set time = time + interval '30 minutes'",
        "update weather_hourly_meteofrance set time = time + interval '30 minutes'");
    assertCoverage(false, "update weather_needs set cell_ids = cast('{}' as bigint[])");
  }

  /** Both verdicts once {@code changes} are applied, which are rolled back after. */
  private void assertCoverage(boolean expected, String... changes) {
    String label = String.join("; ", changes);
    // Begun and rolled back by hand: run() would try to commit a transaction marked for rollback.
    QuarkusTransaction.begin();
    try {
      Map<Long, CellKey> keys = new HashMap<>();
      for (WeatherCell cell : cellRepository.listAll()) {
        keys.put(cell.getId(), new CellKey(cell.getLatIdx(), cell.getLonIdx(), cell.getEleBand()));
      }
      for (String change : changes) {
        entityManager.createNativeStatement(change).execute();
      }
      entityManager.clear();
      Instant now = Instant.now();
      WeatherNeed need = needRepository.findById(ride.getId());
      var cells =
          need.getCellIds().stream()
              .map(id -> Objects.requireNonNull(keys.get(id)))
              .collect(Collectors.toSet());
      boolean java =
          WeatherSource.meteofrance(
              cells,
              seriesLoader.load(cells, need.getFromTime(), need.getToTime()),
              need.getFromTime(),
              need.getToTime(),
              now);
      boolean sql = !needRepository.findCovered(List.of(ride.getId()), now).isEmpty();
      assertEquals(expected, sql, "SQL: " + label);
      assertEquals(expected, java, "Java: " + label);
    } finally {
      QuarkusTransaction.rollback();
    }
  }
}

package fr.pedalons.api.weather;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.user.User;
import fr.pedalons.domain.weather.WeatherCell;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoCircuitBreaker;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway;
import fr.pedalons.infrastructure.openmeteo.OpenMeteoGateway.Location;
import fr.pedalons.repository.weather.WeatherCellRepository;
import fr.pedalons.repository.weather.WeatherDailyRepository;
import fr.pedalons.repository.weather.WeatherHourlyRepository;
import fr.pedalons.service.weather.CellKey;
import fr.pedalons.service.weather.DepartureWeatherGuard;
import fr.pedalons.service.weather.WeatherFetchWorker;
import fr.pedalons.service.weather.WeatherTestFixtures;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code GET /api/teams/{slug}/weather/departure} (docs/LEDGER_*.md API-232): who may read it, the
 * states it answers in, the demand a missing or stale cell writes, and the rate limit. The provider
 * is mocked.
 */
@QuarkusTest
class TeamWeatherResourceTest extends AbstractResourceTest {

  private static final CellKey LYON =
      CellKey.of(WeatherTestFixtures.LYON_LAT, WeatherTestFixtures.LYON_LON);

  @Inject WeatherCellRepository cellRepository;
  @Inject WeatherHourlyRepository hourlyRepository;
  @Inject WeatherDailyRepository dailyRepository;
  @Inject DepartureWeatherGuard guard;
  @Inject WeatherFetchWorker worker;

  @InjectMock OpenMeteoGateway gateway;
  @InjectMock OpenMeteoCircuitBreaker breaker;

  private Instant at;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    guard.clear();
    when(gateway.isEnabled()).thenReturn(false);
    when(breaker.isClosed(any())).thenReturn(true);
    when(breaker.remainingBudget(any())).thenReturn(1_000);
    when(gateway.forecast(anyList()))
        .thenAnswer(invocation -> {
          List<Location> locations = invocation.getArgument(0);
          return locations.stream().map(l -> WeatherTestFixtures.forecast(l, 48, 15, 0)).toList();
        });
    at = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
  }

  private String url(String teamSlug) {
    return "/api/teams/" + teamSlug + "/weather/departure";
  }

  private Response get(String token, String teamSlug, Object lat, Object lon, Object when) {
    var spec = given();
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    if (lat != null) {
      spec = spec.queryParam("lat", lat);
    }
    if (lon != null) {
      spec = spec.queryParam("lon", lon);
    }
    if (when != null) {
      spec = spec.queryParam("at", when);
    }
    return spec.when().get(url(teamSlug));
  }

  private Response read(String token) {
    return get(token, team1Slug, WeatherTestFixtures.LYON_LAT, WeatherTestFixtures.LYON_LON, at);
  }

  private void seed(Instant fetchedAt) {
    Instant start = at.minus(Duration.ofHours(3));
    LocalDate day = at.atZone(ZoneOffset.UTC).toLocalDate();
    QuarkusTransaction.requiringNew()
        .run(() ->
            WeatherTestFixtures.seedCell(
                cellRepository,
                hourlyRepository,
                dailyRepository,
                LYON,
                fetchedAt,
                fetchedAt,
                WeatherTestFixtures.hours(start, at.plus(Duration.ofHours(3))),
                15,
                WeatherTestFixtures.dates(day.minusDays(1), day.plusDays(1))));
  }

  private WeatherCell cell() {
    return QuarkusTransaction.requiringNew()
        .call(() -> WeatherTestFixtures.cell(cellRepository, LYON));
  }

  @Test
  void rights() {
    read(null).then().statusCode(401);
    read(getAccessToken(USER3)).then().statusCode(403);
    read(getAccessToken(USER4)).then().statusCode(403);
    read(getAccessToken(USER2)).then().statusCode(200);
    read(getAccessToken(USER1)).then().statusCode(200);
    User admin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
    read(jwtService.generateAccessToken(admin)).then().statusCode(200);
    get(
            getAccessToken(USER1),
            "unknown-team",
            WeatherTestFixtures.LYON_LAT,
            WeatherTestFixtures.LYON_LON,
            at)
        .then()
        .statusCode(404);
  }

  @Test
  void ridesModuleOff_isForbidden() {
    dataService.setTeamFeatureFlags(team1, false, true, true, true, true);
    read(getAccessToken(USER1)).then().statusCode(403);
  }

  @Test
  void validation() {
    String t = getAccessToken(USER1);
    get(t, team1Slug, 91, 4.8, at).then().statusCode(400).body("code", equalTo("VALIDATION"));
    get(t, team1Slug, 45.7, -181, at).then().statusCode(400).body("code", equalTo("VALIDATION"));
    get(t, team1Slug, null, 4.8, at).then().statusCode(400).body("code", equalTo("VALIDATION"));
    get(t, team1Slug, 45.7, 4.8, null).then().statusCode(400).body("code", equalTo("VALIDATION"));
    get(t, team1Slug, 45.7, 4.8, "demain")
        .then()
        .statusCode(400)
        .body("code", equalTo("BAD_REQUEST"));
  }

  @Test
  void past_isOutOfRange() {
    get(
            getAccessToken(USER1),
            team1Slug,
            WeatherTestFixtures.LYON_LAT,
            WeatherTestFixtures.LYON_LON,
            Instant.now().minus(Duration.ofHours(2)))
        .then()
        .statusCode(200)
        .body("departure.status", equalTo("OUT_OF_RANGE"))
        .body("availableFrom", nullValue())
        .body("attribution.name", notNullValue());
    assertNull(cell());
  }

  @Test
  void beyondSevenDays_isNotYetAvailable() {
    when(gateway.isEnabled()).thenReturn(true);
    Instant far = Instant.now().plus(Duration.ofDays(9)).truncatedTo(ChronoUnit.SECONDS);
    get(
            getAccessToken(USER1),
            team1Slug,
            WeatherTestFixtures.LYON_LAT,
            WeatherTestFixtures.LYON_LON,
            far)
        .then()
        .statusCode(200)
        .body("departure.status", equalTo("NOT_YET_AVAILABLE"))
        .body("availableFrom", equalTo(far.minus(Duration.ofDays(7)).toString()));
    assertNull(cell());
  }

  @Test
  void freshCell_isOk_andRevalidates() {
    seed(Instant.now().minus(Duration.ofMinutes(10)));
    Response r = read(getAccessToken(USER1));
    r.then()
        .statusCode(200)
        .header("Cache-Control", equalTo("private, no-cache"))
        .header("ETag", notNullValue())
        .body("departure.status", equalTo("OK"))
        .body("departure.conditions", notNullValue())
        .body("departure.sunrise", notNullValue())
        .body("departure.sunset", notNullValue())
        .body("attribution.url", notNullValue());
    String etag = r.getHeader("ETag");
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .header("If-None-Match", etag)
        .queryParam("lat", WeatherTestFixtures.LYON_LAT)
        .queryParam("lon", WeatherTestFixtures.LYON_LON)
        .queryParam("at", at)
        .when()
        .get(url(team1Slug))
        .then()
        .statusCode(304);
  }

  @Test
  void staleCell_isStaleAndAskedAgain() {
    when(gateway.isEnabled()).thenReturn(true);
    Instant old = Instant.now().minus(Duration.ofDays(2));
    seed(old);
    read(getAccessToken(USER1))
        .then()
        .statusCode(200)
        .body("departure.status", equalTo("STALE"))
        .body("departure.conditions", notNullValue());
    WeatherCell cell = cell();
    assertEquals(at, cell.getNearestNeedAt());
    assertFalse(cell.getLastDemandAt().isBefore(Instant.now().minus(Duration.ofMinutes(1))));
  }

  @Test
  void missingCell_isUnavailableAndAskedFor() {
    when(gateway.isEnabled()).thenReturn(true);
    read(getAccessToken(USER1))
        .then()
        .statusCode(200)
        .header("Cache-Control", equalTo("no-store"))
        .header("ETag", nullValue())
        .body("departure.status", equalTo("UNAVAILABLE"));
    WeatherCell cell = cell();
    assertNotNull(cell);
    assertEquals(at, cell.getNearestNeedAt());
    assertFalse(cell.getNextRefreshAt().isAfter(Instant.now()));
    assertNull(cell.getFetchedAt());

    worker.fetchDue();

    read(getAccessToken(USER1)).then().statusCode(200).body("departure.status", equalTo("OK"));
  }

  @Test
  void workerOff_asksForNothing() {
    read(getAccessToken(USER1))
        .then()
        .statusCode(200)
        .body("departure.status", equalTo("UNAVAILABLE"));
    assertNull(cell());
  }

  @Test
  void rateLimit() {
    seed(Instant.now().minus(Duration.ofMinutes(10)));
    String t = getAccessToken(USER1);
    for (int i = 0; i < 60; i++) {
      read(t).then().statusCode(200);
    }
    ValidatableResponse limited = read(t).then().statusCode(429);
    limited
        .header("Retry-After", notNullValue())
        .body("code", equalTo("DEPARTURE_WEATHER_RATE_LIMITED"));
    read(getAccessToken(USER2)).then().statusCode(200);
  }

  @Test
  void pastReads_doNotCount() {
    seed(Instant.now().minus(Duration.ofMinutes(10)));
    String t = getAccessToken(USER1);
    Instant past = Instant.now().minus(Duration.ofHours(2));
    for (int i = 0; i < 61; i++) {
      get(t, team1Slug, WeatherTestFixtures.LYON_LAT, WeatherTestFixtures.LYON_LON, past)
          .then()
          .statusCode(200);
    }
    read(t).then().statusCode(200);
  }
}

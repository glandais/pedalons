package fr.pedalons.api.limits;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.service.limits.LimitsClock;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import jakarta.ws.rs.core.MediaType;
import java.io.File;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The daily cap on the saves of a dated GPX preview that ask for new weather cells
 * (docs/LEDGER_*.md API-154): 50 per account and UTC day, then a 429 that writes nothing, while
 * everything asking for no new cell still passes.
 */
@QuarkusTest
class PreviewForecastQuotaResourceTest extends AbstractResourceTest {

  private static final int CAP = 50;
  private static final File EXAMPLE_GPX = new File("src/test/resources/example.gpx");

  @Inject LimitsClock clock;
  @Inject EntityManager em;

  private LocalDate today;
  private String upcoming;
  private String laterUpcoming;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    // Fixed, so that midnight UTC does not fall within a test
    Instant now = Instant.now();
    clock.setForTest(Clock.fixed(now, ZoneOffset.UTC));
    today = LocalDate.ofInstant(now, ZoneOffset.UTC);
    upcoming = today.plusDays(3) + "T08:30:00";
    laterUpcoming = today.plusDays(4) + "T08:30:00";
  }

  @AfterEach
  void restoreClock() {
    clock.setForTest(null);
  }

  private ValidatableResponse upload(String departure) {
    var request =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .multiPart("gpxFile", EXAMPLE_GPX, "application/gpx+xml");
    if (departure != null) {
      request = request.multiPart("departure", departure);
    }
    return request.when().post("/api/gpx-previews").then();
  }

  private ValidatableResponse put(String id, String previewJson, boolean newFile) {
    var request =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .multiPart("preview", previewJson, MediaType.APPLICATION_JSON);
    if (newFile) {
      request = request.multiPart("gpxFile", EXAMPLE_GPX, "application/gpx+xml");
    }
    return request.when().put("/api/gpx-previews/" + id).then();
  }

  private static void assertRefused(ValidatableResponse response) {
    response
        .statusCode(429)
        .header("Retry-After", notNullValue())
        .body("code", equalTo("PREVIEW_FORECAST_DAILY_LIMIT_REACHED"));
  }

  private void setSaves(int saves) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createNativeStatement(
                    "insert into preview_forecast_daily_saves (id, user_id, day, saves)"
                        + " values (1, :userId, :day, :saves)"
                        + " on conflict (user_id, day) do update set saves = excluded.saves")
                .setParameter("userId", user1.getId())
                .setParameter("day", today)
                .setParameter("saves", saves)
                .execute());
  }

  private int saves() {
    List<Integer> found =
        QuarkusTransaction.requiringNew()
            .call(() ->
                em.createQuery(
                        "select s.saves from PreviewForecastDailySave s where s.userId = :userId",
                        Integer.class)
                    .setParameter("userId", user1.getId())
                    .getResultList());
    return found.isEmpty() ? 0 : found.getFirst();
  }

  @Test
  void onlyTheSavesAskingForNewCells_count() {
    String id = upload(null).statusCode(201).extract().path("id");
    assertEquals(0, saves(), "undated");

    put(id, "{\"name\":\"Dated\",\"departure\":\"" + upcoming + "\"}", false).statusCode(200);
    assertEquals(1, saves(), "a date given to an undated preview");

    put(id, "{\"name\":\"Renamed\",\"averageSpeed\":30}", false).statusCode(200);
    put(id, "{\"name\":\"Moved\",\"departure\":\"" + laterUpcoming + "\"}", false).statusCode(200);
    assertEquals(1, saves(), "the same cells");

    put(id, "{\"name\":\"New track\"}", true).statusCode(200);
    assertEquals(2, saves(), "a new track");

    upload(upcoming).statusCode(201);
    assertEquals(3, saves(), "a creation with a date");
  }

  @Test
  void pastTheCap_aNewTrackIsRefused_andWritesNothing_theRestPasses() {
    String id = upload(upcoming).statusCode(201).extract().path("id");
    setSaves(CAP - 1);
    put(id, "{\"name\":\"Last\"}", true).statusCode(200);
    assertEquals(CAP, saves());

    assertRefused(put(id, "{\"name\":\"Too many\"}", true));
    assertRefused(upload(upcoming));

    given()
        .when()
        .get("/api/gpx-previews/" + id)
        .then()
        .statusCode(200)
        .body("name", equalTo("Last"));
    assertEquals(CAP, saves());
    put(id, "{\"name\":\"Renamed\"}", false).statusCode(200);
    upload(null).statusCode(201);
    put(id, "{\"name\":\"Undated\",\"clearDeparture\":true}", true)
        .statusCode(200)
        .body("departureTime", nullValue());
    // The date removed around the change does not go round the cap
    assertRefused(put(id, "{\"name\":\"Back\",\"departure\":\"" + upcoming + "\"}", false));
  }

  @Test
  void pastTheCap_aCopyIsMadeWithoutTheDate() {
    String id = upload(upcoming).statusCode(201).extract().path("id");
    setSaves(CAP);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(MediaType.APPLICATION_JSON)
        .body("{\"name\":\"Copy\"}")
        .when()
        .post("/api/gpx-previews/" + id + "/copy")
        .then()
        .statusCode(201)
        .body("departureTime", nullValue());
  }

  @Test
  void theNextUtcDay_startsAgain() {
    setSaves(CAP);
    assertRefused(upload(upcoming));

    clock.setForTest(
        Clock.fixed(today.plusDays(1).atTime(0, 1).toInstant(ZoneOffset.UTC), ZoneOffset.UTC));

    upload(upcoming).statusCode(201);
  }
}

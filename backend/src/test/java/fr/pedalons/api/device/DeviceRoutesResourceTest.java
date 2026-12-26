package fr.pedalons.api.device;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.team.Team;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WindDirection;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.specification.RequestSpecification;
import jakarta.ws.rs.core.MediaType;
import java.io.File;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

@QuarkusTest
class DeviceRoutesResourceTest extends AbstractResourceTest {

  private String routeSlug;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    // Create route via REST API to generate FIT file
    routeSlug = createRouteWithGpx(team1Slug, USER1, "Test Route", Visibility.PUBLIC);
  }

  /**
   * Helper method to create a route via REST API with GPX file upload. This triggers the full GPX
   * processing pipeline that generates the FIT file.
   */
  private String createRouteWithGpx(
      String teamSlug, String user, String name, Visibility visibility) {
    File gpxFile = new File("src/test/resources/example.gpx");
    RouteRequest routeRequest =
        new RouteRequest(
            name,
            MediaDto.builder().markdown("Test route").build(),
            SurfaceType.ROAD,
            visibility,
            null);

    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .multiPart("route", routeRequest, MediaType.APPLICATION_JSON)
        .multiPart("gpxFile", gpxFile, "application/gpx+xml")
        .when()
        .post("/api/teams/" + teamSlug + "/routes")
        .then()
        .statusCode(201)
        .extract()
        .path("slug");
  }

  // ==================== Get Routes ====================

  @Test
  void getRoutes_withAuth_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/device/routes")
        .then()
        .statusCode(200)
        .body("routes", notNullValue());
  }

  @Test
  void getRoutes_withLatLon_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("lat", 48.8566)
        .queryParam("lon", 2.3522)
        .when()
        .get("/api/device/routes")
        .then()
        .statusCode(200)
        .body("routes", notNullValue());
  }

  @Test
  void getRoutes_withoutAuth_shouldReturn401() {
    given().when().get("/api/device/routes").then().statusCode(401);
  }

  /**
   * Without a position no team is left out of the capped list: the teams take turns
   * (docs/LEDGER_*.md API-324). The third team's routes are the oldest here, so sorting by date
   * alone would drop it.
   */
  @Test
  void getRoutes_withoutPosition_listsEveryTeam() {
    Team team3 = dataService.createTeam(user1, "Team 3", "team-3", Visibility.TEAM);
    createTenRoutes(team3, 47.2, -1.55);
    createTenRoutes(team2, 47.2, -1.55);
    createTenRoutes(team1, 47.2, -1.55);

    List<Map<String, Object>> routes = getRoutes(null, null);

    assertEquals(20, routes.size());
    Map<Object, Long> countByTeam =
        routes.stream()
            .collect(Collectors.groupingBy(r -> r.get("teamSlug"), Collectors.counting()));
    assertEquals(Set.of(team1Slug, team2Slug, team3.getSlug()), countByTeam.keySet());
    assertTrue(
        countByTeam.values().stream().allMatch(count -> count == 6 || count == 7),
        () -> "Uneven share: " + countByTeam);
    // The latest route of each team first, the most recent of them leading.
    assertEquals(
        List.of(team1.getName() + " 10", team2.getName() + " 10", team3.getName() + " 10"),
        routes.stream().limit(3).map(r -> r.get("routeName")).toList());
  }

  /** With a position, proximity still comes first, whatever the teams and the dates. */
  @Test
  void getRoutes_withPosition_listsTheNearestFirst() {
    createTenRoutes(team2, 48.85, 2.35);
    createTenRoutes(team1, 47.2, -1.55);

    List<Map<String, Object>> routes = getRoutes(48.8566, 2.3522);

    assertEquals(20, routes.size());
    assertEquals(
        Collections.nCopies(10, team2Slug),
        routes.stream().limit(10).map(r -> r.get("teamSlug")).toList());
  }

  /** Ten routes from that start named « team n », the tenth being the latest. */
  private void createTenRoutes(Team team, double startLat, double startLon) {
    for (int i = 1; i <= 10; i++) {
      dataService.createRouteWithProperties(
          team,
          user1,
          team.getName() + " " + i,
          Visibility.PUBLIC,
          10000,
          100,
          SurfaceType.ROAD,
          WindDirection.NORTH,
          startLat,
          startLon,
          startLat + 0.1,
          startLon + 0.1);
    }
  }

  private List<Map<String, Object>> getRoutes(@Nullable Double lat, @Nullable Double lon) {
    RequestSpecification request = given().auth().oauth2(getAccessToken(USER1));
    if (lat != null && lon != null) {
      request.queryParam("lat", lat).queryParam("lon", lon);
    }
    return request
        .when()
        .get("/api/device/routes")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath()
        .getList("routes");
  }

  /**
   * The ride's start, its first departure (docs/LEDGER_*.md API-345), goes out as the absolute instant it is stored as: the devices parse it as UTC
   * and render it in their own zone. The route starts in Nantes (Europe/Paris, never UTC), so any
   * re-reading of that instant at the departure's local time would shift it by one or two hours.
   * The only group leaves later than the ride's own time: the ride leaves with it.
   */
  @Test
  void getRoutes_rideStart_isTheFirstDepartureUnshifted() {
    ZoneId paris = ZoneId.of("Europe/Paris");
    LocalDate day = LocalDate.now(paris).plusDays(2);
    Instant rideStart = day.atTime(LocalTime.of(7, 30)).atZone(paris).toInstant();
    Instant groupStart = day.atTime(LocalTime.of(9, 0)).atZone(paris).toInstant();
    RideRequest request =
        new RideRequest(
            "Sortie appareils",
            MediaDto.builder().markdown("Sortie").build(),
            wall(rideStart),
            Status.PUBLISHED,
            Visibility.TEAM,
            null,
            null,
            null,
            List.of(
                GroupRequest.builder()
                    .name("Groupe tardif")
                    .time(LocalTime.of(9, 0))
                    .routeSlug(routeSlug)
                    .build()),
            null);
    String rideSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/rides")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    String startDateTime =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .get("/api/device/routes")
            .then()
            .statusCode(200)
            .extract()
            .path("rides.find { it.rideSlug == '" + rideSlug + "' }.startDateTime");

    assertEquals(groupStart, Instant.parse(startDateTime));
  }

  /**
   * Each entry carries its own start: the group's stored {@code start_at}, the departure the weather
   * and the stored end read too (docs/LEDGER_*.md API-60). The ride is in Europe/Paris: it leaves
   * at 7:30 Paris, a group without a time leaves with it, a group at 9:00 leaves at 9:00 Paris on the
   * ride's local date — expressed in UTC, so one or two hours earlier depending on the date's offset
   * (the DST edges themselves are covered by {@code EventTimezoneResolverTest}). The ride's own
   * startDateTime is the first of them, here its own time, and its zone goes along with it; a ride has no entry of
   * its own, only its groups do.
   */
  @Test
  void getRoutes_entryStart_isTheGroupsStoredStartAt() {
    ZoneId paris = ZoneId.of("Europe/Paris");
    LocalDate day = LocalDate.now(paris).plusDays(2);
    Instant rideStart = day.atTime(LocalTime.of(7, 30)).atZone(paris).toInstant();
    Instant lateGroupStart = day.atTime(LocalTime.of(9, 0)).atZone(paris).toInstant();
    RideRequest request =
        new RideRequest(
            "Sortie deux groupes",
            MediaDto.builder().markdown("Sortie").build(),
            wall(rideStart),
            Status.PUBLISHED,
            Visibility.TEAM,
            null,
            null,
            null,
            List.of(
                GroupRequest.builder().name("Groupe sans heure").routeSlug(routeSlug).build(),
                GroupRequest.builder()
                    .name("Groupe de 9 h")
                    .time(LocalTime.of(9, 0))
                    .routeSlug(routeSlug)
                    .build()),
            null);
    String rideSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/rides")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");

    String ride = "rides.find { it.rideSlug == '" + rideSlug + "' }";
    var json =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .when()
            .get("/api/device/routes")
            .then()
            .statusCode(200)
            .extract()
            .jsonPath();

    assertEquals(rideStart, Instant.parse(json.getString(ride + ".startDateTime")));
    assertEquals("Europe/Paris", json.getString(ride + ".timezone"));
    assertEquals(
        rideStart,
        Instant.parse(
            json.getString(
                ride + ".entries.find { it.groupName == 'Groupe sans heure' }.startDateTime")));
    assertEquals(
        lateGroupStart,
        Instant.parse(
            json.getString(
                ride + ".entries.find { it.groupName == 'Groupe de 9 h' }.startDateTime")));
  }

  // ==================== Download FIT ====================

  @Test
  void downloadFit_asMember_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/device/routes/" + team1Slug + "/" + routeSlug + "/fit")
        .then()
        .statusCode(200)
        .contentType("application/vnd.ant.fit")
        .header("Content-Disposition", containsString(routeSlug + ".fit"));
  }

  @Test
  void downloadFit_asAdmin_shouldSucceed() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/device/routes/" + team1Slug + "/" + routeSlug + "/fit")
        .then()
        .statusCode(200)
        .contentType("application/vnd.ant.fit");
  }

  @Test
  void downloadFit_withoutAuth_shouldReturn401() {
    given()
        .when()
        .get("/api/device/routes/" + team1Slug + "/" + routeSlug + "/fit")
        .then()
        .statusCode(401);
  }

  @Test
  void downloadFit_asNonMember_shouldReturn404() {
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/device/routes/" + team1Slug + "/" + routeSlug + "/fit")
        .then()
        .statusCode(404);
  }

  @Test
  void downloadFit_nonexistentRoute_shouldReturn404() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/device/routes/" + team1Slug + "/nonexistent-route/fit")
        .then()
        .statusCode(404);
  }

  @Test
  void downloadFit_nonexistentTeam_shouldReturn404() {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/device/routes/nonexistent-team/" + routeSlug + "/fit")
        .then()
        .statusCode(404);
  }

  @Test
  void downloadFit_onPrivateTeam_asMember_shouldSucceed() {
    String privateRouteSlug =
        createRouteWithGpx(team2Slug, USER1, "Private Route", Visibility.TEAM);

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .when()
        .get("/api/device/routes/" + team2Slug + "/" + privateRouteSlug + "/fit")
        .then()
        .statusCode(200)
        .contentType("application/vnd.ant.fit");
  }

  @Test
  void downloadFit_onPrivateTeam_asNonMember_shouldReturn404() {
    String privateRouteSlug =
        createRouteWithGpx(team2Slug, USER1, "Private Route", Visibility.TEAM);

    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .when()
        .get("/api/device/routes/" + team2Slug + "/" + privateRouteSlug + "/fit")
        .then()
        .statusCode(404);
  }
}

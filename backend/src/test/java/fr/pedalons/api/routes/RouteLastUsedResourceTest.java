package fr.pedalons.api.routes;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.trip.Trip;
import fr.pedalons.domain.trip.TripStage;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WindDirection;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code lastUsedAt}, {@code sortBy=LAST_USED}, and the start, end and wind of a list row
 * (docs/LEDGER_*.md API-232), and the ride the sheet fills in left out of both
 * (docs/LEDGER_*.md WEB-260).
 */
@QuarkusTest
class RouteLastUsedResourceTest extends AbstractResourceTest {

  private static final Instant NOW = Instant.now().truncatedTo(ChronoUnit.SECONDS);

  private Route routeA;
  private Route routeB;
  private Route routeC;
  private Route routeD;

  private static Instant days(long d) {
    return NOW.plus(Duration.ofDays(d));
  }

  private String teamList() {
    return "/api/teams/" + team1Slug + "/routes";
  }

  private Response as(String token, String path) {
    var spec = given();
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().get(path);
  }

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    routeA = dataService.createRoute(team1, user1, "Route A", Visibility.PUBLIC);
    routeB = dataService.createRoute(team1, user1, "Route B", Visibility.PUBLIC);
    routeC = dataService.createRoute(team1, user1, "Route C", Visibility.PUBLIC);
    routeD = dataService.createRoute(team1, user1, "Route D", Visibility.PUBLIC);

    // A: a group's route of a ride at J-10 and of another at J-3 — and a deleted ride at J+2 that
    // must not count.
    Ride old = dataService.createRide(team1, user1, "Old", "old-ride", days(-10));
    var oldGroup = dataService.createRideGroup(user1, old, "Groupe ancien");
    dataService.setRideGroupRoute(oldGroup, routeA);
    Ride recent = dataService.createRide(team1, user1, "Recent", "recent-ride", days(-3));
    var group = dataService.createRideGroup(user1, recent, "Groupe");
    dataService.setRideGroupRoute(group, routeA);
    Ride deleted = dataService.createRide(team1, user1, "Deleted", "deleted-ride", days(2));
    var deletedGroup = dataService.createRideGroup(user1, deleted, "Groupe supprimé");
    dataService.setRideGroupRoute(deletedGroup, routeA);
    dataService.deleteRide(deleted);

    // C: a draft at J-1 counts.
    Ride draft =
        dataService.createRide(team1, user1, "Draft", "draft-ride", days(-1), Status.DRAFT);
    var draftGroup = dataService.createRideGroup(user1, draft, "Groupe brouillon");
    dataService.setRideGroupRoute(draftGroup, routeC);

    // D: only a trip stage, which does not count.
    Trip trip = dataService.createTrip(team1, user1, "Trip", days(-2));
    TripStage stage = dataService.createTripStage(user1, trip, "Stage");
    dataService.setTripStageRoute(stage, routeD);
  }

  private static String row(String name) {
    return "routes.find { it.name == '" + name + "' }";
  }

  @Test
  void lastUsedAt_isTheLatestRideOfItsOwnRouteOrAGroups() {
    Response r = as(getAccessToken(USER1), teamList()).then().statusCode(200).extract().response();
    assertEquals(days(-3), Instant.parse(r.path(row("Route A") + ".lastUsedAt")));
    assertEquals(days(-1), Instant.parse(r.path(row("Route C") + ".lastUsedAt")));
    r.then()
        .body(row("Route B"), not(hasKey("lastUsedAt")))
        .body(row("Route D"), not(hasKey("lastUsedAt")));
  }

  @Test
  void lastUsedAt_onlyForModerators() {
    User admin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
    String[] moderators = {getAccessToken(USER1), getAccessToken(USER2), testTokens.site(admin)};
    for (String token : moderators) {
      for (String view : List.of("", "?view=COMPACT")) {
        as(token, teamList() + view)
            .then()
            .statusCode(200)
            .body(row("Route A") + ".lastUsedAt", notNullValue());
      }
    }
    List<String> others = new ArrayList<>();
    others.add(getAccessToken(USER3));
    others.add(getAccessToken(USER4));
    others.add(null);
    for (String token : others) {
      for (String view : List.of("", "?view=COMPACT")) {
        as(token, teamList() + view)
            .then()
            .statusCode(200)
            .body(row("Route A"), not(hasKey("lastUsedAt")));
      }
    }
  }

  @Test
  void sortByLastUsed_neverUsedFirstThenLatest() {
    // Descending: never used first (id descending: D, B), then the most recent.
    as(getAccessToken(USER1), teamList() + "?sortBy=LAST_USED")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route D", "Route B", "Route C", "Route A"));
    as(getAccessToken(USER1), teamList() + "?sortBy=LAST_USED&sortDir=ASC")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route A", "Route C", "Route B", "Route D"));

    // Pages of two: no duplicate, no gap.
    List<String> paged = new ArrayList<>();
    for (int page = 0; page < 2; page++) {
      List<String> names =
          as(getAccessToken(USER1), teamList() + "?sortBy=LAST_USED&size=2&page=" + page)
              .then()
              .statusCode(200)
              .extract()
              .path("routes.name");
      paged.addAll(names);
    }
    assertEquals(List.of("Route D", "Route B", "Route C", "Route A"), paged);

    List<String> pagedAsc = new ArrayList<>();
    for (int page = 0; page < 2; page++) {
      List<String> names =
          as(
                  getAccessToken(USER1),
                  teamList() + "?sortBy=LAST_USED&sortDir=ASC&size=2&page=" + page)
              .then()
              .statusCode(200)
              .extract()
              .path("routes.name");
      pagedAsc.addAll(names);
    }
    assertEquals(List.of("Route A", "Route C", "Route B", "Route D"), pagedAsc);
  }

  @Test
  void sortByLastUsed_refused() {
    for (String token : new String[] {getAccessToken(USER3), getAccessToken(USER4)}) {
      as(token, teamList() + "?sortBy=LAST_USED")
          .then()
          .statusCode(400)
          .body("code", equalTo("VALIDATION"))
          .body("errorDetails.fieldErrors.field", hasItem("sortBy"));
    }
    as(getAccessToken(USER1), "/api/routes?sortBy=LAST_USED")
        .then()
        .statusCode(400)
        .body("errorDetails.fieldErrors.field", hasItem("sortBy"));
    as(getAccessToken(USER1), teamList() + "/count?sortBy=LAST_USED").then().statusCode(200);
  }

  @Test
  void lastUsedExceptRide_leavesOutThatRideOnly() {
    // The ride being filled in is the latest use of A: the previous one shows instead.
    Response r =
        as(getAccessToken(USER1), teamList() + "?lastUsedExceptRide=recent-ride")
            .then()
            .statusCode(200)
            .extract()
            .response();
    assertEquals(days(-10), Instant.parse(r.path(row("Route A") + ".lastUsedAt")));
    // Every other ride still counts, drafts included (API-232).
    assertEquals(days(-1), Instant.parse(r.path(row("Route C") + ".lastUsedAt")));

    // A route only the left-out draft uses has no last use at all.
    as(getAccessToken(USER1), teamList() + "?lastUsedExceptRide=draft-ride&view=COMPACT")
        .then()
        .statusCode(200)
        .body(row("Route C"), not(hasKey("lastUsedAt")))
        .body(row("Route A") + ".lastUsedAt", notNullValue());
  }

  @Test
  void lastUsedExceptRide_sortsWithoutThatRide() {
    // Without the draft, C is never used: ascending puts A alone first, the rest by id.
    as(
            getAccessToken(USER1),
            teamList() + "?sortBy=LAST_USED&sortDir=ASC&lastUsedExceptRide=draft-ride")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route A", "Route B", "Route C", "Route D"));
    as(getAccessToken(USER1), teamList() + "?sortBy=LAST_USED&lastUsedExceptRide=draft-ride")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route D", "Route C", "Route B", "Route A"));
    // The count takes the parameter and ignores it.
    as(getAccessToken(USER1), teamList() + "/count?sortBy=LAST_USED&lastUsedExceptRide=draft-ride")
        .then()
        .statusCode(200);
  }

  @Test
  void lastUsedExceptRide_unknownOrOtherTeam_changesNothing() {
    // Another team's ride of the same slug, using A later than any team1 ride.
    Ride foreign = dataService.createRide(team2, user2, "Foreign", "recent-ride", days(5));
    var foreignGroup = dataService.createRideGroup(user2, foreign, "Groupe ailleurs");
    dataService.setRideGroupRoute(foreignGroup, routeA);

    for (String slug : List.of("no-such-ride", "recent-ride")) {
      Response r =
          as(getAccessToken(USER1), teamList() + "?lastUsedExceptRide=" + slug)
              .then()
              .statusCode(200)
              .extract()
              .response();
      // "recent-ride" leaves out team1's ride only: team2's of the same slug still counts.
      assertEquals(days(5), Instant.parse(r.path(row("Route A") + ".lastUsedAt")), slug);
      assertEquals(days(-1), Instant.parse(r.path(row("Route C") + ".lastUsedAt")), slug);
    }
    // A member who does not organise still gets no date, parameter or not.
    as(getAccessToken(USER3), teamList() + "?lastUsedExceptRide=recent-ride")
        .then()
        .statusCode(200)
        .body(row("Route A"), not(hasKey("lastUsedAt")));
  }

  @Test
  void listRow_carriesStartEndAndWind() {
    Route wind =
        dataService.createRouteWithProperties(
            team1,
            user1,
            "Route Vent",
            Visibility.PUBLIC,
            40000,
            400,
            SurfaceType.ROAD,
            WindDirection.NORTH_EAST,
            45.0,
            6.0,
            45.1,
            6.1);
    for (String view : List.of("", "?view=COMPACT")) {
      as(getAccessToken(USER3), teamList() + view)
          .then()
          .statusCode(200)
          .body(row("Route Vent") + ".start.type", equalTo("Point"))
          .body(row("Route Vent") + ".start.coordinates", contains(6.0f, 45.0f))
          .body(row("Route Vent") + ".end.type", equalTo("Point"))
          .body(row("Route Vent") + ".end.coordinates", contains(6.1f, 45.1f))
          .body(row("Route Vent") + ".windDirection", equalTo(wind.getWindDirection().name()));
    }
    as(getAccessToken(USER3), teamList()).then().body("routes", not(empty()));
  }

  /** A ride counts at its first departure, whatever route that group rides (API-345). */
  @Test
  void lastUsedAt_readsTheRidesFirstDeparture() {
    // B and D: a ride whose own time is tomorrow, but whose first group, on D, left five days ago.
    Ride early = dataService.createRide(team1, user1, "Early", "early-ride", days(1));
    var onB = dataService.createRideGroup(user1, early, "Sur B");
    dataService.setRideGroupRoute(onB, routeB);
    var onD = dataService.createRideGroup(user1, early, "Sur D");
    dataService.setRideGroupRoute(onD, routeD);
    dataService.setRideGroupStart(onD, days(-5));
    // A: the latest by its own time, not by its first departure, so J-3 stays the last use.
    Ride older = dataService.createRide(team1, user1, "Older", "older-ride", days(3));
    var onA = dataService.createRideGroup(user1, older, "Sur A");
    dataService.setRideGroupRoute(onA, routeA);
    dataService.setRideGroupStart(onA, days(-20));

    Response r = as(getAccessToken(USER1), teamList()).then().statusCode(200).extract().response();
    assertEquals(days(-3), Instant.parse(r.path(row("Route A") + ".lastUsedAt")));
    assertEquals(days(-5), Instant.parse(r.path(row("Route B") + ".lastUsedAt")));
    assertEquals(days(-5), Instant.parse(r.path(row("Route D") + ".lastUsedAt")));

    as(getAccessToken(USER1), teamList() + "?sortBy=LAST_USED&sortDir=ASC")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route B", "Route D", "Route A", "Route C"));
    as(
            getAccessToken(USER1),
            teamList() + "?sortBy=LAST_USED&sortDir=ASC&lastUsedExceptRide=early-ride")
        .then()
        .statusCode(200)
        .body("routes.name", contains("Route A", "Route C", "Route B", "Route D"))
        .body(row("Route B"), not(hasKey("lastUsedAt")));
  }
}

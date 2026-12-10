package fr.pedalons.api.rides;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.routes.request.RouteDuplicateRequest;
import fr.pedalons.dto.routes.request.RouteRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import jakarta.ws.rs.core.MediaType;
import java.io.File;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code RideRequest.createdRouteSlugs} and {@code RouteDto.createdForRideId}: the routes made for
 * a ride from the ride sheet are marked by the save of that ride (docs/LEDGER_*.md API-246).
 */
@QuarkusTest
class RideCreatedRoutesResourceTest extends AbstractResourceTest {

  private final Instant soon =
      Instant.now().plus(10, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);

  private Route mine;
  private Route mineUnnamed;
  private Route byOrganizer;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    mine = dataService.createRoute(team1, user1, "Mine", Visibility.PUBLIC);
    mineUnnamed = dataService.createRoute(team1, user1, "Mine Unnamed", Visibility.PUBLIC);
    byOrganizer = dataService.createRoute(team1, user2, "By Organizer", Visibility.PUBLIC);
  }

  private RideRequest ride(String name, List<String> routeSlugs, List<String> created) {
    return new RideRequest(
        name,
        MediaDto.builder().markdown("Sortie").build(),
        wall(soon),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        null,
        null,
        null,
        routeSlugs.stream()
            .map(slug -> GroupRequest.builder().name("Groupe").routeSlug(slug).build())
            .toList(),
        null,
        null,
        null,
        null,
        created);
  }

  private RequestSpecification asAdmin() {
    return given().auth().oauth2(getAccessToken(USER1)).contentType("application/json");
  }

  private long post(RideRequest request) {
    String id =
        asAdmin()
            .body(request)
            .when()
            .post("/api/teams/" + team1Slug + "/rides")
            .then()
            .statusCode(201)
            .extract()
            .path("id");
    return TsidUtils.toLong(id);
  }

  private void put(String rideSlug, RideRequest request) {
    asAdmin()
        .body(request)
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + rideSlug)
        .then()
        .statusCode(200);
  }

  private String routeUrl(Route route) {
    return "/api/teams/" + team1Slug + "/routes/" + route.getSlug();
  }

  @Test
  void post_marksTheRoutesTheGroupsNameAndTheCallerCreated() {
    Route linked = dataService.createRoute(team1, user1, "Already Linked", Visibility.PUBLIC);
    dataService.setRouteCreatedForRide(linked, 12_345L);
    Route elsewhere = dataService.createRoute(team2, user1, "Other Team", Visibility.PUBLIC);

    long rideId =
        post(
            ride(
                "Sortie",
                List.of(mine.getSlug(), byOrganizer.getSlug(), linked.getSlug()),
                List.of(
                    mine.getSlug(),
                    // not named by any group
                    mineUnnamed.getSlug(),
                    // created by someone else
                    byOrganizer.getSlug(),
                    // already made for another ride
                    linked.getSlug(),
                    // another team's, and an unknown one: ignored, no error
                    elsewhere.getSlug(),
                    "no-such-route")));

    assertEquals(rideId, dataService.storedCreatedForRideId(mine));
    assertNull(dataService.storedCreatedForRideId(mineUnnamed));
    assertNull(dataService.storedCreatedForRideId(byOrganizer));
    assertEquals(12_345L, dataService.storedCreatedForRideId(linked));
    assertNull(dataService.storedCreatedForRideId(elsewhere));
  }

  @Test
  void post_withoutTheField_marksNothing() {
    post(ride("Sortie", List.of(mine.getSlug()), null));
    post(ride("Sortie bis", List.of(mine.getSlug()), List.of()));
    assertNull(dataService.storedCreatedForRideId(mine));
  }

  @Test
  void marking_leavesTheRouteVersionAndUpdatedAtAlone() {
    List<Object> before = dataService.storedVersionAndUpdatedAt(mine);
    post(ride("Sortie", List.of(mine.getSlug()), List.of(mine.getSlug())));
    assertEquals(before, dataService.storedVersionAndUpdatedAt(mine));
  }

  @Test
  void put_marksTheRoutes_andTheFirstLinkIsNeverRewritten() {
    Ride existing = dataService.createRide(team1, user1, "Brouillon", "brouillon", soon);
    Ride second = dataService.createRide(team1, user1, "Seconde", "seconde", soon);

    put(
        existing.getSlug(),
        ride("Brouillon", List.of(mine.getSlug()), List.of(mine.getSlug(), mineUnnamed.getSlug())));
    assertEquals(existing.getId(), dataService.storedCreatedForRideId(mine));
    assertNull(dataService.storedCreatedForRideId(mineUnnamed));

    // Taken by another ride, which lists it as made for it: the first link stays
    put(second.getSlug(), ride("Seconde", List.of(mine.getSlug()), List.of(mine.getSlug())));
    assertEquals(existing.getId(), dataService.storedCreatedForRideId(mine));
  }

  @Test
  void createdForRideId_isOnlyForTheMembersOfTheTeam() {
    long rideId = post(ride("Sortie", List.of(mine.getSlug()), List.of(mine.getSlug())));
    String expected = TsidUtils.toString(rideId);
    User admin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");

    for (String token :
        List.of(
            getAccessToken(USER1), getAccessToken(USER3), jwtService.generateAccessToken(admin))) {
      given()
          .auth()
          .oauth2(token)
          .get(routeUrl(mine))
          .then()
          .statusCode(200)
          .body("createdForRideId", equalTo(expected));
      given()
          .auth()
          .oauth2(token)
          .get("/api/teams/" + team1Slug + "/routes")
          .then()
          .body(
              "routes.find { it.slug == '" + mine.getSlug() + "' }.createdForRideId",
              equalTo(expected));
    }

    // An anonymous visitor and a user of no team read the public route, without the link
    for (String token : new String[] {null, getAccessToken(USER4)}) {
      RequestSpecification spec = given();
      if (token != null) {
        spec = spec.auth().oauth2(token);
      }
      spec.get(routeUrl(mine)).then().statusCode(200).body("$", not(hasKey("createdForRideId")));
      spec.get("/api/teams/" + team1Slug + "/routes")
          .then()
          .body(
              "routes.find { it.slug == '" + mine.getSlug() + "' }",
              not(hasKey("createdForRideId")));
      spec.queryParam("slug", mine.getSlug())
          .get("/api/teams/" + team1Slug + "/routes/bulk")
          .then()
          .body("routes[0]", not(hasKey("createdForRideId")));
    }
    // The public list across teams shows no link either, to a user of no team
    given()
        .auth()
        .oauth2(getAccessToken(USER4))
        .get("/api/routes")
        .then()
        .body(
            "routes.find { it.slug == '" + mine.getSlug() + "' }", not(hasKey("createdForRideId")));
  }

  @Test
  void aSoftDeletedRide_keepsTheLink() {
    Ride existing = dataService.createRide(team1, user1, "Brouillon", "brouillon", soon);
    put(existing.getSlug(), ride("Brouillon", List.of(mine.getSlug()), List.of(mine.getSlug())));
    dataService.deleteRide(existing);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .get(routeUrl(mine))
        .then()
        .body("createdForRideId", equalTo(TsidUtils.toString(existing.getId())));
  }

  @Test
  void duplicatingARoute_copiesNeitherTheLinkNorTheLineage() {
    Response created =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .multiPart(
                "route",
                new RouteRequest(
                    "Source",
                    MediaDto.builder().build(),
                    SurfaceType.ROAD,
                    Visibility.PUBLIC,
                    null),
                MediaType.APPLICATION_JSON)
            .multiPart("gpxFile", new File("src/test/resources/example.gpx"), "application/gpx+xml")
            .post("/api/teams/" + team1Slug + "/routes");
    created.then().statusCode(201);
    Route source = dataService.findRoute(team1, created.path("slug"));
    dataService.setRouteCreatedForRide(source, 12_345L);
    dataService.setRouteLineage(source, mine.getId(), 10f);

    String copySlug =
        asAdmin()
            .body(new RouteDuplicateRequest("Copie de Source"))
            .post("/api/teams/" + team1Slug + "/routes/" + source.getSlug() + "/duplicate")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");
    Route copy = dataService.findRoute(team1, copySlug);
    assertNull(dataService.storedCreatedForRideId(copy));
    assertNull(dataService.storedDerivedFromId(copy));
  }
}

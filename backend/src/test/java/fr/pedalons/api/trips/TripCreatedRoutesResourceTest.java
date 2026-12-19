package fr.pedalons.api.trips;

import static fr.pedalons.util.WallTimes.wall;
import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.trips.request.StageRequest;
import fr.pedalons.dto.trips.request.TripRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.Visibility;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import io.restassured.specification.RequestSpecification;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * {@code TripRequest.createdRouteSlugs} and {@code RouteDto.createdForTripId}: the routes made for a
 * trip from the trip sheet are marked by the save of that trip (docs/LEDGER_*.md API-301).
 */
@QuarkusTest
class TripCreatedRoutesResourceTest extends AbstractResourceTest {

  private final Instant soon =
      Instant.now().plus(10, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);

  private Route mine;
  private Route mineUnnamed;
  private Route byOrganizer;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.setTeamModules(team1, true, true);
    mine = dataService.createRoute(team1, user1, "Mine", Visibility.PUBLIC);
    mineUnnamed = dataService.createRoute(team1, user1, "Mine Unnamed", Visibility.PUBLIC);
    byOrganizer = dataService.createRoute(team1, user2, "By Organizer", Visibility.PUBLIC);
  }

  private TripRequest trip(
      @Nullable String overall, List<String> stageSlugs, @Nullable List<String> created) {
    return new TripRequest(
        "Voyage",
        MediaDto.builder().build(),
        wall(soon),
        Status.PUBLISHED,
        Visibility.PUBLIC,
        overall,
        null,
        stageSlugs.stream()
            .map(slug ->
                StageRequest.builder()
                    .name("Étape")
                    .dateTime(wall(soon))
                    .routeSlug(slug)
                    .media(MediaDto.builder().build())
                    .build())
            .toList(),
        null,
        null,
        created,
        null);
  }

  private RequestSpecification asAdmin() {
    return given().auth().oauth2(getAccessToken(USER1)).contentType("application/json");
  }

  private JsonPath post(TripRequest request) {
    return asAdmin()
        .body(request)
        .post("/api/teams/" + team1Slug + "/trips")
        .then()
        .statusCode(201)
        .extract()
        .jsonPath();
  }

  private void put(String slug, TripRequest request) {
    asAdmin()
        .body(request)
        .put("/api/teams/" + team1Slug + "/trips/" + slug)
        .then()
        .statusCode(200);
  }

  private static long id(JsonPath trip) {
    return TsidUtils.toLong(trip.getString("id"));
  }

  @Test
  void post_marksTheRoutesTheTripNamesAndTheCallerCreated() {
    Route forRide = dataService.createRoute(team1, user1, "For A Ride", Visibility.PUBLIC);
    dataService.setRouteCreatedForRide(forRide, 12_345L);
    Route overall = dataService.createRoute(team1, user1, "Overall", Visibility.PUBLIC);
    List<Object> before = dataService.storedVersionAndUpdatedAt(mine);

    long tripId =
        id(
            post(
                trip(
                    overall.getSlug(),
                    List.of(mine.getSlug(), byOrganizer.getSlug(), forRide.getSlug()),
                    List.of(
                        mine.getSlug(),
                        overall.getSlug(),
                        // not named by the trip
                        mineUnnamed.getSlug(),
                        // created by someone else
                        byOrganizer.getSlug(),
                        // already made for a ride
                        forRide.getSlug(),
                        "no-such-route"))));

    assertEquals(tripId, dataService.storedCreatedForTripId(mine));
    assertEquals(tripId, dataService.storedCreatedForTripId(overall));
    assertNull(dataService.storedCreatedForTripId(mineUnnamed));
    assertNull(dataService.storedCreatedForTripId(byOrganizer));
    assertNull(dataService.storedCreatedForTripId(forRide));
    assertEquals(12_345L, dataService.storedCreatedForRideId(forRide));
    // The route itself is untouched
    assertEquals(before, dataService.storedVersionAndUpdatedAt(mine));
  }

  @Test
  void put_marksTheRoutes_andTheFirstLinkIsNeverRewritten() {
    JsonPath first = post(trip(null, List.of(), null));
    JsonPath second = post(trip(null, List.of(), List.of()));

    put(
        first.getString("slug"),
        trip(null, List.of(mine.getSlug()), List.of(mine.getSlug(), mineUnnamed.getSlug())));
    assertEquals(id(first), dataService.storedCreatedForTripId(mine));
    assertNull(dataService.storedCreatedForTripId(mineUnnamed));

    put(second.getString("slug"), trip(null, List.of(mine.getSlug()), List.of(mine.getSlug())));
    assertEquals(id(first), dataService.storedCreatedForTripId(mine));
  }

  @Test
  void createdForTripId_isOnlyForTheMembersOfTheTeam() {
    String expected =
        post(trip(null, List.of(mine.getSlug()), List.of(mine.getSlug()))).getString("id");
    String url = "/api/teams/" + team1Slug + "/routes/" + mine.getSlug();

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .get(url)
        .then()
        .statusCode(200)
        .body("createdForTripId", equalTo(expected));
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("slug", mine.getSlug())
        .get("/api/teams/" + team1Slug + "/routes/bulk")
        .then()
        .body("routes[0].createdForTripId", equalTo(expected));
    given().get(url).then().statusCode(200).body("$", not(hasKey("createdForTripId")));
    given()
        .get("/api/teams/" + team1Slug + "/routes")
        .then()
        .body(
            "routes.find { it.slug == '" + mine.getSlug() + "' }", not(hasKey("createdForTripId")));
  }
}

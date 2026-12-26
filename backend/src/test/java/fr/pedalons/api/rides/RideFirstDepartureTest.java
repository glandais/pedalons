package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.common.BaseEntity;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WindDirection;
import fr.pedalons.repository.ride.RideRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.weather.RideWeatherPlans;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A ride leaves at the first departure of its groups, a registered rider at their own group's
 * (docs/LEDGER_*.md API-343): {@code finished}, the order and the bounds of the lists, the ICS file
 * and the weather plan; the devices' rides and the usages of a route (docs/LEDGER_*.md API-345).
 */
@QuarkusTest
class RideFirstDepartureTest extends AbstractResourceTest {

  @Inject RideRepository rideRepository;
  @Inject RideWeatherPlans weatherPlans;
  @Inject DomainResolver domainResolver;

  private final Instant now = Instant.now().truncatedTo(ChronoUnit.SECONDS);

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.setTeamModules(team1, true, true);
    domainResolver.setDomainForTest(domain);
  }

  private static Duration hours(int h) {
    return Duration.ofHours(h);
  }

  private static String id(BaseEntity entity) {
    return TsidUtils.toString(entity.getId());
  }

  private Ride ride(String slug, Instant dateTime) {
    return dataService.createRide(team1, user1, slug, slug, dateTime);
  }

  private RideGroup group(Ride ride, String name, int order, Instant startAt) {
    RideGroup group = dataService.createRideGroup(user1, ride, name, order);
    dataService.setRideGroupStart(group, startAt);
    return group;
  }

  private RequestSpecification as(String user) {
    return given().auth().oauth2(getAccessToken(user));
  }

  private String rides() {
    return "/api/teams/" + team1Slug + "/rides/";
  }

  private String publications() {
    return "/api/teams/" + team1Slug + "/publications";
  }

  @Test
  void finished_followsTheCallersGroup_elseTheFirstDeparture() {
    Ride ride = ride("sortie", now.plus(hours(1)));
    group(ride, "A", 0, now.minus(Duration.ofMinutes(10)));
    RideGroup later = group(ride, "B", 1, now.plus(hours(2)));
    dataService.createParticipation(later, user3);

    as(USER1).get(rides() + "sortie").then().statusCode(200).body("finished", equalTo(true));
    as(USER1).get(publications()).then().body("publications[0].finished", equalTo(true));
    as(USER3).get(rides() + "sortie").then().body("finished", equalTo(false));
    as(USER3).get(publications()).then().body("publications[0].finished", equalTo(false));
  }

  @Test
  void lists_orderByTheFirstDeparture_orTheCallersGroup() {
    Ride x = ride("x", now.plus(hours(9)));
    group(x, "A", 0, now.plus(hours(7)));
    RideGroup late = group(x, "B", 1, now.plus(hours(10)));
    Ride y = ride("y", now.plus(hours(8)));
    RideGroup only = group(y, "A", 0, now.plus(hours(8)));
    dataService.createParticipation(late, user3);
    dataService.createParticipation(only, user3);

    as(USER1)
        .queryParam("when", "UPCOMING_FIRST")
        .get(publications())
        .then()
        .statusCode(200)
        .body("publications.id", contains(id(x), id(y)));
    as(USER1)
        .queryParam("sortDir", "ASC")
        .queryParam("size", 1)
        .queryParam("page", 1)
        .get(publications())
        .then()
        .body("publications.id", contains(id(y)));
    as(USER1).get(publications()).then().body("publications.id", contains(id(y), id(x)));
    as(USER3)
        .queryParam("when", "UPCOMING_FIRST")
        .queryParam("participating", true)
        .get(publications())
        .then()
        .body("publications.id", contains(id(y), id(x)));
    // And so does the whole list: a card dates the ride by the group joined.
    as(USER3)
        .queryParam("when", "UPCOMING_FIRST")
        .get(publications())
        .then()
        .body("publications.id", contains(id(y), id(x)));
    // The bounds read the same start.
    as(USER1)
        .queryParam("to", now.plus(Duration.ofMinutes(450)).toString())
        .get(publications())
        .then()
        .body("publications.id", contains(id(x)));
    as(USER3)
        .queryParam("to", now.plus(Duration.ofMinutes(450)).toString())
        .get(publications())
        .then()
        .statusCode(200)
        .body("publications", hasSize(0));
  }

  @Test
  void ics_startsAtTheFirstDeparture_orAtTheCallersGroup() {
    Ride ride = ride("sortie", now.plus(hours(30)));
    group(ride, "A", 0, now.plus(hours(28)));
    RideGroup later = group(ride, "B", 1, now.plus(hours(31)));
    dataService.createParticipation(later, user3);
    DateTimeFormatter ics =
        DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss").withZone(ZoneOffset.UTC);

    String anyone = as(USER1).get(rides() + "sortie/ics").then().extract().asString();
    String registered = as(USER3).get(rides() + "sortie/ics").then().extract().asString();

    assertThat(anyone, containsString("DTSTART:" + ics.format(now.plus(hours(28)))));
    assertThat(registered, containsString("DTSTART:" + ics.format(now.plus(hours(31)))));
  }

  @Test
  void weatherPlan_leavesWithTheFirstGroup() {
    Ride ride = ride("sortie", now.plus(hours(30)));
    group(ride, "A", 0, now.plus(hours(32)));
    group(ride, "B", 1, now.plus(hours(33)));

    RideWeatherPlans.RidePlan plan =
        QuarkusTransaction.requiringNew()
            .call(() -> weatherPlans.plan(rideRepository.findById(ride.getId())));

    assertEquals(now.plus(hours(32)), plan.departureTime());
    assertEquals(now.plus(hours(32)), plan.earliest());
  }

  /** With a start: a device entry reads it. */
  private Route route(String name) {
    return dataService.createRouteWithProperties(
        team1,
        user1,
        name,
        Visibility.PUBLIC,
        50000,
        500,
        SurfaceType.ROAD,
        WindDirection.NORTH,
        47.2,
        -1.55,
        47.3,
        -1.5);
  }

  /** A ride a device lists: its one group, leaving at {@code firstStart}, has a route. */
  private void deviceRide(String slug, Instant dateTime, Instant firstStart, Route route) {
    dataService.setRideGroupRoute(group(ride(slug, dateTime), "A", 0, firstStart), route);
  }

  /** The devices' window, D-1 to D+7, reads the first departure (docs/LEDGER_*.md API-345). */
  @Test
  void deviceRides_windowReadsTheFirstDeparture() {
    Route route = route("Boucle");
    int week = 7 * 24;
    deviceRide("ahead-in", now.plus(hours(week + 1)), now.plus(hours(week - 1)), route);
    deviceRide("ahead-out", now.plus(hours(week - 1)), now.plus(hours(week + 1)), route);
    deviceRide("past-in", now.minus(hours(25)), now.minus(hours(23)), route);
    deviceRide("past-out", now.minus(hours(23)), now.minus(hours(25)), route);

    as(USER1)
        .get("/api/device/routes")
        .then()
        .statusCode(200)
        .body("rides.rideSlug", containsInAnyOrder("ahead-in", "past-in"));
  }

  @Test
  void deviceRides_startAndSortAtTheFirstDeparture() {
    Route route = route("Boucle");
    // The ride's own time would put « y » first.
    Ride x = ride("x", now.plus(hours(5)));
    group(x, "Sans parcours", 0, now.plus(hours(1)));
    dataService.setRideGroupRoute(group(x, "B", 1, now.plus(hours(6))), route);
    deviceRide("y", now.plus(hours(3)), now.plus(hours(3)), route);

    JsonPath json = as(USER1).get("/api/device/routes").then().statusCode(200).extract().jsonPath();

    assertEquals(List.of("x", "y"), json.getList("rides.rideSlug"));
    // The group without a route is no entry, but the ride leaves with it.
    assertEquals(now.plus(hours(1)), Instant.parse(json.getString("rides[0].startDateTime")));
    assertEquals(
        now.plus(hours(6)), Instant.parse(json.getString("rides[0].entries[0].startDateTime")));
    assertEquals(now.plus(hours(3)), Instant.parse(json.getString("rides[1].startDateTime")));
  }

  /** The usages of a route, latest first, by the first departure (docs/LEDGER_*.md API-345). */
  @Test
  void routeUsages_dateAndSortAtTheFirstDeparture() {
    Route route = route("Boucle");
    // The ride's own time would put « x » first; its first group does not ride the route.
    Ride x = ride("x", now.plus(hours(9)));
    group(x, "Ailleurs", 0, now.plus(hours(2)));
    dataService.setRideGroupRoute(group(x, "Ici", 1, now.plus(hours(9))), route);
    Ride y = ride("y", now.plus(hours(5)));
    dataService.setRideGroupRoute(group(y, "Ici", 0, now.plus(hours(5))), route);

    JsonPath json =
        as(USER1)
            .get("/api/teams/" + team1Slug + "/routes/" + route.getSlug() + "/usages")
            .then()
            .statusCode(200)
            .extract()
            .jsonPath();

    assertEquals(List.of("y", "x"), json.getList("usages.slug"));
    assertEquals(now.plus(hours(5)), Instant.parse(json.getString("usages[0].dateTime")));
    assertEquals(now.plus(hours(2)), Instant.parse(json.getString("usages[1].dateTime")));
    assertEquals(List.of("Ici"), json.getList("usages[1].viaChildNames"));
  }
}

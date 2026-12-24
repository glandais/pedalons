package fr.pedalons.api.ridetemplates;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.place.Place;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.ridetemplate.RideTemplate;
import fr.pedalons.domain.ridetemplate.RideTemplateGroup;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.tag.Tag;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.ridetemplates.request.RideSeriesPublication;
import fr.pedalons.dto.ridetemplates.request.RideSeriesRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateGroupRequest;
import fr.pedalons.dto.ridetemplates.request.RideTemplateRequest;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TagTarget;
import fr.pedalons.enums.Visibility;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * A programme of rides from a template: {@code POST /api/teams/{team}/ride-templates/{slug}/rides}
 * and the {@code template} filter of the team's publications (docs/LEDGER_*.md WEB-254).
 */
@QuarkusTest
class RideSeriesResourceTest extends AbstractResourceTest {

  @Inject NotificationTestData notifications;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  /** The Sundays at 08:00 from next week on, as wall times. */
  private static List<EventDateTime> sundays(int count) {
    LocalDate first =
        LocalDate.now().plusWeeks(1).with(TemporalAdjusters.nextOrSame(java.time.DayOfWeek.SUNDAY));
    return IntStream.range(0, count)
        .mapToObj(
            i -> EventDateTime.local(LocalDateTime.of(first.plusWeeks(i), LocalTime.of(8, 0))))
        .toList();
  }

  private ValidatableResponse createTemplate(
      @Nullable Integer nextNumber,
      @Nullable List<String> tagIds,
      @Nullable String startPlaceId,
      @Nullable String endPlaceId) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideTemplateRequest(
                "Sortie du dimanche",
                "Rendez-vous **devant le café**",
                Visibility.PUBLIC,
                Status.PUBLISHED,
                List.of(
                    RideTemplateGroupRequest.builder()
                        .name("Groupe A")
                        .time(LocalTime.of(8, 30))
                        .averageSpeed(28.0f)
                        .build(),
                    RideTemplateGroupRequest.builder()
                        .name("Groupe B")
                        .time(LocalTime.of(8, 45))
                        .averageSpeed(24.0f)
                        .build()),
                tagIds,
                nextNumber,
                startPlaceId,
                endPlaceId))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates")
        .then()
        .statusCode(201);
  }

  private ValidatableResponse programme(
      String userName, String teamSlug, String templateSlug, List<EventDateTime> dates) {
    return given()
        .auth()
        .oauth2(getAccessToken(userName))
        .contentType("application/json")
        .body(new RideSeriesRequest(dates))
        .when()
        .post("/api/teams/" + teamSlug + "/ride-templates/" + templateSlug + "/rides")
        .then();
  }

  private ValidatableResponse ridesOf(String templateId) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("type", "RIDE")
        .queryParam("template", templateId)
        .queryParam("size", 50)
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .statusCode(200);
  }

  private ValidatableResponse getTemplate(String slug) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(200);
  }

  // ==================== What a ride of the programme takes ====================

  @Test
  void eightDates_createEightDraftsFromTheTemplate() {
    Tag tag = dataService.createTag(team1, user1, TagTarget.RIDE, "Route");
    Place start = dataService.createPlace(team1, user1, "Café du port");
    Place end = dataService.createPlace(team1, user1, "Halle");
    String tagId = TsidUtils.toString(tag.getId());
    ValidatableResponse template =
        createTemplate(
            12, List.of(tagId), TsidUtils.toString(start.getId()), TsidUtils.toString(end.getId()));
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");

    programme(USER2, team1Slug, slug, sundays(8))
        .statusCode(201)
        .body("rides", hasSize(8))
        .body("rides.status", everyItem(equalTo("DRAFT")))
        .body("rides.publishAt", everyItem(nullValue()))
        .body("rides.templateId", everyItem(equalTo(templateId)))
        .body("rides.visibility", everyItem(equalTo("PUBLIC")))
        .body("rides.media.markdown", everyItem(equalTo("Rendez-vous **devant le café**")))
        .body("rides.startPlace.id", everyItem(equalTo(TsidUtils.toString(start.getId()))))
        .body("rides.endPlace.id", everyItem(equalTo(TsidUtils.toString(end.getId()))))
        .body("rides[0].tags.id", contains(tagId))
        .body("rides[0].groups.name", contains("Groupe A", "Groupe B"))
        .body("rides[0].groups.averageSpeed", contains(28.0f, 24.0f))
        .body("rides[0].groups.routeSlug", everyItem(nullValue()))
        .body("rides[0].groups.leader", everyItem(nullValue()))
        .body("rides[7].groups.routeSlug", everyItem(nullValue()));
  }

  @Test
  void theNumbering_followsTheDates_andRaisesTheCounterOnce() {
    String slug = createTemplate(12, null, null, null).extract().path("slug");
    List<EventDateTime> dates = new ArrayList<>(sundays(8));
    // In disorder: the numbers follow the calendar, not the request.
    java.util.Collections.reverse(dates);
    List<String> expected =
        IntStream.range(12, 20).mapToObj(n -> "Sortie du dimanche #" + n).toList();

    programme(USER2, team1Slug, slug, dates)
        .statusCode(201)
        .body("rides.name", contains(expected.toArray()));

    getTemplate(slug).body("nextNumber", equalTo(20));

    // A second programme numbers on.
    programme(USER2, team1Slug, slug, List.of(sundays(9).get(8)))
        .statusCode(201)
        .body("rides[0].name", equalTo("Sortie du dimanche #20"));
    getTemplate(slug).body("nextNumber", equalTo(21));
  }

  @Test
  void aTemplateWithoutCounter_givesItsNameToEveryRide_withDistinctSlugs() {
    String slug = createTemplate(null, null, null, null).extract().path("slug");

    ValidatableResponse response =
        programme(USER1, team1Slug, slug, sundays(3))
            .statusCode(201)
            .body("rides.name", everyItem(equalTo("Sortie du dimanche")));
    List<String> slugs = response.extract().path("rides.slug");
    org.junit.jupiter.api.Assertions.assertEquals(3, slugs.stream().distinct().count());

    getTemplate(slug).body("nextNumber", nullValue());
  }

  // ==================== Refusals: nothing is created ====================

  @Test
  void noDate_is400() {
    ValidatableResponse template = createTemplate(5, null, null, null);
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");

    programme(USER1, team1Slug, slug, List.of()).statusCode(400);

    ridesOf(templateId).body("total", equalTo(0));
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  @Test
  void twentySevenDates_is400() {
    ValidatableResponse template = createTemplate(5, null, null, null);
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");

    programme(USER1, team1Slug, slug, sundays(RideSeriesRequest.MAX_DATES + 1)).statusCode(400);

    ridesOf(templateId).body("total", equalTo(0));
  }

  @Test
  void twentySixDates_isTheLimit() {
    String slug = createTemplate(null, null, null, null).extract().path("slug");

    programme(USER1, team1Slug, slug, sundays(RideSeriesRequest.MAX_DATES))
        .statusCode(201)
        .body("rides", hasSize(RideSeriesRequest.MAX_DATES));
  }

  @Test
  void theSameDateTwice_is400_andCreatesNothing() {
    ValidatableResponse template = createTemplate(5, null, null, null);
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");
    List<EventDateTime> dates = new ArrayList<>(sundays(3));
    dates.add(dates.get(1));

    programme(USER1, team1Slug, slug, dates)
        .statusCode(400)
        .body("code", equalTo("RIDE_SERIES_DUPLICATE_DATE"));

    ridesOf(templateId).body("total", equalTo(0));
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  // ==================== Who may ====================

  @Test
  void aMember_is403() {
    String slug = createTemplate(5, null, null, null).extract().path("slug");

    programme(USER3, team1Slug, slug, sundays(2)).statusCode(403);
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  @Test
  void aNonMember_is403() {
    String slug = createTemplate(5, null, null, null).extract().path("slug");

    programme(USER4, team1Slug, slug, sundays(2)).statusCode(403);
  }

  @Test
  void anonymous_is401() {
    String slug = createTemplate(5, null, null, null).extract().path("slug");

    given()
        .contentType("application/json")
        .body(new RideSeriesRequest(sundays(2)))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates/" + slug + "/rides")
        .then()
        .statusCode(401);
  }

  @Test
  void anUnknownTemplate_is404() {
    programme(USER1, team1Slug, "no-such-template", sundays(2)).statusCode(404);
  }

  @Test
  void aTemplateOfAnotherTeam_is404() {
    String slug = createTemplate(5, null, null, null).extract().path("slug");

    // USER1 organizes team2 as well: the template is looked up in the team of the path only.
    programme(USER1, team2Slug, slug, sundays(2)).statusCode(404);
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  @Test
  void anotherDomain_is404() {
    String slug = createTemplate(5, null, null, null).extract().path("slug");
    Domain other = dataService.createDomain("other.localhost", "Other", "http://other.localhost");
    User otherUser = dataService.createUser(other, EMAIL1, "Organizer elsewhere");

    given()
        .header("X-Forwarded-Host", "other.localhost")
        .auth()
        .oauth2(testTokens.site(otherUser))
        .contentType("application/json")
        .body(new RideSeriesRequest(sundays(2)))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates/" + slug + "/rides")
        .then()
        .statusCode(404);
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  // ==================== The programme's list ====================

  @Test
  void theTemplateFilter_keepsOnlyTheRidesOfThatTemplate() {
    ValidatableResponse first = createTemplate(1, null, null, null);
    String firstSlug = first.extract().path("slug");
    String firstId = first.extract().path("id");
    String secondSlug =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType("application/json")
            .body(
                new RideTemplateRequest(
                    "Sortie du mercredi",
                    "",
                    Visibility.TEAM,
                    Status.PUBLISHED,
                    List.of(RideTemplateGroupRequest.builder().name("Unique").build()),
                    null,
                    1))
            .when()
            .post("/api/teams/" + team1Slug + "/ride-templates")
            .then()
            .statusCode(201)
            .extract()
            .path("slug");
    dataService.createRide(
        team1,
        user1,
        "Sortie sans modèle",
        "sortie-sans-modele",
        Instant.now().plusSeconds(86_400));

    programme(USER1, team1Slug, firstSlug, sundays(3)).statusCode(201);
    programme(USER1, team1Slug, secondSlug, sundays(2)).statusCode(201);

    ridesOf(firstId)
        .body("total", equalTo(3))
        .body("publications.templateId", everyItem(equalTo(firstId)));

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("type", "RIDE")
        .queryParam("template", firstId)
        .when()
        .get("/api/teams/" + team1Slug + "/publications/count")
        .then()
        .statusCode(200)
        .body("total", equalTo(3));

    // An id that is no TSID matches nothing rather than everything.
    ridesOf("not-a-tsid").body("total", equalTo(0));
  }

  @Test
  void theTemplateFilter_showsTheDraftsToNoPlainMember() {
    ValidatableResponse template = createTemplate(1, null, null, null);
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");
    programme(USER1, team1Slug, slug, sundays(2)).statusCode(201);

    given()
        .auth()
        .oauth2(getAccessToken(USER3))
        .queryParam("type", "RIDE")
        .queryParam("template", templateId)
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .statusCode(200)
        .body("total", equalTo(0));
  }

  // ==================== Scheduled publication (docs/LEDGER_*.md WEB-410) ====================

  private ValidatableResponse programme(
      String templateSlug, List<EventDateTime> dates, int daysBefore, String time) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType("application/json")
        .body(
            new RideSeriesRequest(
                dates, new RideSeriesPublication(daysBefore, LocalTime.parse(time))))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates/" + templateSlug + "/rides")
        .then();
  }

  /** The publication the rule gives the ride of {@code date} in {@code zone}. */
  private static Instant planned(EventDateTime date, String zone, int daysBefore, String time) {
    return date.wallTime()
        .toLocalDate()
        .minusDays(daysBefore)
        .atTime(LocalTime.parse(time))
        .atZone(ZoneId.of(zone))
        .toInstant();
  }

  @Test
  void eachDraft_getsItsOwnPublishAt_andNobodyIsNotified() {
    String slug = createTemplate(1, null, null, null).extract().path("slug");
    List<EventDateTime> dates = sundays(8);

    ValidatableResponse response =
        programme(slug, dates, 5, "18:00")
            .statusCode(201)
            .body("rides.status", everyItem(equalTo("DRAFT")));

    for (int i = 0; i < dates.size(); i++) {
      String publishAt = response.extract().path("rides[" + i + "].publishAt");
      String zone = response.extract().path("rides[" + i + "].timezone");
      assertEquals(planned(dates.get(i), zone, 5, "18:00"), Instant.parse(publishAt));
    }
    assertTrue(notifications.events().isEmpty());

    // The version the response carries is the stored one.
    String rideSlug = response.extract().path("rides[0].slug");
    Integer version = response.extract().path("rides[0].version");
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/" + rideSlug)
        .then()
        .statusCode(200)
        .body("version", equalTo(version))
        .body("publishAt", notNullValue());
  }

  @Test
  void aPublicationAlreadyPast_leavesThatRideAnOrdinaryDraft() {
    String slug = createTemplate(12, null, null, null).extract().path("slug");
    EventDateTime tomorrow =
        EventDateTime.local(LocalDate.now().plusDays(1).atTime(LocalTime.of(8, 0)));

    programme(slug, List.of(tomorrow, sundays(3).get(2)), 5, "18:00")
        .statusCode(201)
        .body("rides.status", everyItem(equalTo("DRAFT")))
        .body("rides.name", contains("Sortie du dimanche #12", "Sortie du dimanche #13"))
        .body("rides[0].publishAt", nullValue())
        .body("rides[1].publishAt", notNullValue());
    assertTrue(notifications.events().isEmpty());
  }

  /** The rides are at 08:00, their first group leaves at 08:30: the group's departure counts. */
  @Test
  void aPublicationNotBeforeTheFirstDeparture_isNotScheduled() {
    String slug = createTemplate(null, null, null, null).extract().path("slug");

    programme(slug, sundays(2), 0, "08:30")
        .statusCode(201)
        .body("rides.publishAt", everyItem(nullValue()));
    programme(slug, sundays(2), 0, "08:15")
        .statusCode(201)
        .body("rides.publishAt", everyItem(notNullValue()));
  }

  @Test
  void thePublication_isReadInTheRidesZone() {
    Place tokyo = dataService.createPlaceAt(team1, user1, "Shibuya", 35.66, 139.70);
    String slug =
        createTemplate(null, null, TsidUtils.toString(tokyo.getId()), null).extract().path("slug");
    List<EventDateTime> dates = sundays(1);

    String publishAt =
        programme(slug, dates, 5, "18:00")
            .statusCode(201)
            .body("rides[0].timezone", equalTo("Asia/Tokyo"))
            .extract()
            .path("rides[0].publishAt");
    assertEquals(planned(dates.get(0), "Asia/Tokyo", 5, "18:00"), Instant.parse(publishAt));
  }

  @Test
  void anInvalidPublication_is400_andCreatesNothing() {
    ValidatableResponse template = createTemplate(5, null, null, null);
    String slug = template.extract().path("slug");
    String templateId = template.extract().path("id");

    for (String publication :
        List.of(
            "{\"daysBefore\":-1,\"time\":\"18:00\"}",
            "{\"daysBefore\":31,\"time\":\"18:00\"}",
            "{\"time\":\"18:00\"}",
            "{\"daysBefore\":5}")) {
      given()
          .auth()
          .oauth2(getAccessToken(USER1))
          .contentType("application/json")
          .body(
              "{\"dateTimes\":[\""
                  + sundays(1).get(0).wallTime()
                  + ":00\"],\"publication\":"
                  + publication
                  + "}")
          .when()
          .post("/api/teams/" + team1Slug + "/ride-templates/" + slug + "/rides")
          .then()
          .statusCode(400);
    }

    ridesOf(templateId).body("total", equalTo(0));
    getTemplate(slug).body("nextNumber", equalTo(5));
  }

  // ==================== Routes and leaders (docs/LEDGER_*.md API-339) ====================

  /** A template whose group A keeps {@code route} and user2, and group B user3. */
  private String linkedTemplate(Visibility visibility, Route route) {
    RideTemplate template =
        dataService.createRideTemplate(
            team1, user1, "Jeudi", "jeudi", visibility, Status.PUBLISHED);
    RideTemplateGroup a = dataService.createRideTemplateGroup(user1, template, "A", 28, 20);
    RideTemplateGroup b = dataService.createRideTemplateGroup(user1, template, "B", 24, 20);
    dataService.setRideTemplateGroupSortOrder(b, 1);
    dataService.setRideTemplateGroupLinks(a, route, user2);
    dataService.setRideTemplateGroupLinks(b, null, user3);
    return "jeudi";
  }

  @Test
  void theRides_takeACopyOfTheRoutesAndLeaders() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    String slug = linkedTemplate(Visibility.TEAM, route);
    String leader = TsidUtils.toString(user2.getId());

    ValidatableResponse response =
        programme(USER1, team1Slug, slug, sundays(3))
            .statusCode(201)
            .body("rides.groups.routeSlug.flatten()", hasItem(route.getSlug()))
            .body("rides[0].groups[0].routeSlug", equalTo(route.getSlug()))
            .body("rides[2].groups[0].routeSlug", equalTo(route.getSlug()))
            .body("rides[2].groups[0].leader.id", equalTo(leader))
            .body("rides[2].groups[1].leader.id", equalTo(TsidUtils.toString(user3.getId())))
            .body("rides[2].groups[1].routeSlug", nullValue());
    String rideSlug = response.extract().path("rides[0].slug");

    // A copy, never a living link.
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/teams/" + team1Slug + "/ride-templates/" + slug)
        .then()
        .statusCode(204);
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/" + rideSlug)
        .then()
        .statusCode(200)
        .body("groups[0].routeSlug", equalTo(route.getSlug()))
        .body("groups[0].leader.id", equalTo(leader));
  }

  @Test
  void aDeletedRouteAndADepartedLeader_areLeftOut_andNothingFails() {
    Route route = dataService.createRoute(team1, user1, "Boucle");
    String slug = linkedTemplate(Visibility.TEAM, route);
    dataService.deleteManagedRoute(route);
    dataService.removeMember(user2, team1);

    programme(USER1, team1Slug, slug, sundays(3))
        .statusCode(201)
        .body("rides", hasSize(3))
        .body("rides[2].groups[0].routeSlug", nullValue())
        .body("rides[2].groups[0].leader", nullValue())
        .body("rides[2].groups[1].leader.id", equalTo(TsidUtils.toString(user3.getId())));
  }

  @Test
  void aTeamRouteUnderAPublicTemplate_isLeftOut_andStaysTeam() {
    Route route = dataService.createRoute(team1, user1, "Réservé", Visibility.TEAM);
    String slug = linkedTemplate(Visibility.PUBLIC, route);

    programme(USER1, team1Slug, slug, sundays(2))
        .statusCode(201)
        .body("rides[0].groups[0].routeSlug", nullValue())
        .body("rides[1].groups[0].routeSlug", nullValue());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/routes/" + route.getSlug())
        .then()
        .body("visibility", equalTo("TEAM"));
  }

  @Test
  void leadersSwitchedOff_giveRidesNoLeader_evenOnceBackOn() {
    String slug = linkedTemplate(Visibility.TEAM, dataService.createRoute(team1, user1, "Boucle"));
    dataService.setTeamGroupToggles(team1, true, false);

    String rideSlug =
        programme(USER1, team1Slug, slug, sundays(1))
            .statusCode(201)
            .extract()
            .path("rides[0].slug");
    dataService.setTeamGroupToggles(team1, true, true);

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/" + rideSlug)
        .then()
        .body("groups.leader", everyItem(nullValue()));
  }
}

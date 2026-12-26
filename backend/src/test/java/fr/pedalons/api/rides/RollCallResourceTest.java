package fr.pedalons.api.rides;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.ride.RideParticipation;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.change.ChangeHub;
import fr.pedalons.service.ride.RideDaySweep;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.quarkus.test.junit.mockito.InjectSpy;
import io.restassured.response.ValidatableResponse;
import io.restassured.specification.RequestSpecification;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Who was there when a group left (docs/LEDGER_*.md API-348). team1 has user1 (admin, who created
 * the ride), user2 (organizer), user3 (member) and user4 (member, capitaine of the first group);
 * user5 is not a member. The ride leaves in an hour; user3 and user4 are in the first group, user2
 * in the second.
 */
@QuarkusTest
class RollCallResourceTest extends AbstractResourceTest {

  @Inject RideDaySweep sweep;
  @Inject TestOAuthClients oauthClients;
  @Inject EntityManager em;

  @InjectSpy ChangeHub hub;

  private final Instant soon = Instant.now().plus(1, ChronoUnit.HOURS);

  private Ride ride;
  private RideGroup first;
  private RideGroup second;
  private RideParticipation of3;
  private RideParticipation of4;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);
    dataService.setTeamRollCall(team1, true);
    ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", soon, Visibility.PUBLIC, Status.PUBLISHED);
    first = dataService.createRideGroup(user1, ride, "G1", 0);
    second = dataService.createRideGroup(user1, ride, "G2", 1);
    dataService.setRideGroupLeader(first, user4);
    of3 = dataService.createParticipation(first, user3);
    of4 = dataService.createParticipation(first, user4);
    dataService.createParticipation(second, user2);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  private static String id(RideGroup group) {
    return TsidUtils.toString(group.getId());
  }

  private static String id(User user) {
    return TsidUtils.toString(user.getId());
  }

  private RequestSpecification as(String token) {
    return given().auth().oauth2(token).contentType("application/json");
  }

  private String base() {
    return "/api/teams/" + team1Slug + "/rides/sortie";
  }

  private String path(RideGroup group) {
    return base() + "/groups/" + id(group) + "/roll-call";
  }

  private ValidatableResponse read(String user, RideGroup group) {
    return as(getAccessToken(user)).when().get(path(group)).then();
  }

  private static Map<String, Object> mark(String userId, boolean present) {
    return Map.of("userId", userId, "present", present);
  }

  private static Map<String, Object> marks(List<Map<String, Object>> marks) {
    return Map.of("marks", marks);
  }

  private ValidatableResponse tick(String user, RideGroup group, User who, boolean present) {
    return as(getAccessToken(user))
        .body(marks(List.of(mark(id(who), present))))
        .when()
        .patch(path(group))
        .then();
  }

  private static String presentOf(User user) {
    return "people.find { it.user.id == '" + id(user) + "' }.present";
  }

  private @Nullable Instant presentAt(RideGroup group, User user) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery(
                    "select p from RideParticipation p"
                        + " where p.rideGroup.id = :g and p.user.id = :u",
                    RideParticipation.class)
                .setParameter("g", group.getId())
                .setParameter("u", user.getId())
                .getSingleResult()
                .getPresentAt());
  }

  private long ticked() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery(
                    "select count(p) from RideParticipation p where p.presentAt is not null",
                    Long.class)
                .getSingleResult());
  }

  private long registrations() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select count(p) from RideParticipation p", Long.class)
                .getSingleResult());
  }

  private void start(RideGroup group, Instant at) {
    dataService.setRideGroupStart(group, at);
  }

  private void status(Status status, boolean deleted) {
    QuarkusTransaction.requiringNew()
        .run(() -> {
          Ride managed = em.find(Ride.class, ride.getId());
          managed.setStatus(status);
          managed.setDeleted(deleted);
        });
  }

  private void leaveTeam(User user) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createQuery("delete from UserTeam u where u.user.id = :u")
                .setParameter("u", user.getId())
                .executeUpdate());
  }

  // ── The setting ────────────────────────────────────────────────────────────

  private Map<String, Object> teamBody(@Nullable Boolean enableRollCall) {
    Map<String, Object> body = new LinkedHashMap<>();
    body.put("name", team1.getName());
    body.put("media", Map.of());
    body.put("visibility", "PUBLIC");
    for (String flag :
        List.of("enableTrips", "enableAds", "enablePosts", "enableRides", "enableRoutes")) {
      body.put(flag, true);
    }
    body.put("enableMemberDirectory", false);
    if (enableRollCall != null) {
      body.put("enableRollCall", enableRollCall);
    }
    return body;
  }

  private ValidatableResponse teamPut(String user, @Nullable Boolean enableRollCall) {
    return as(getAccessToken(user))
        .body(teamBody(enableRollCall))
        .when()
        .put("/api/teams/" + team1Slug)
        .then();
  }

  @Test
  void theSetting_isOffUntilAnAdministratorTurnsItOn_andAnUpdateWithoutItLeavesIt() {
    as(getAccessToken(USER1))
        .when()
        .get("/api/teams/" + team2Slug)
        .then()
        .statusCode(200)
        .body("enableRollCall", equalTo(false));

    teamPut(USER1, null).statusCode(200).body("enableRollCall", equalTo(true));
    teamPut(USER1, false).statusCode(200).body("enableRollCall", equalTo(false));
    teamPut(USER1, null).statusCode(200).body("enableRollCall", equalTo(false));
    teamPut(USER2, true).statusCode(403);
    teamPut(USER1, null).body("enableRollCall", equalTo(false));

    Map<String, Object> creation = teamBody(null);
    creation.put("name", "Nouvelle équipe");
    as(getAccessToken(USER1))
        .body(creation)
        .when()
        .post("/api/teams")
        .then()
        .statusCode(201)
        .body("enableRollCall", equalTo(false));
  }

  @Test
  void theSettingOff_closesBoth_andKeepsTheTicks() {
    tick(USER4, first, user3, true).statusCode(200);
    teamPut(USER1, false).statusCode(200);

    read(USER4, first).statusCode(409).body("code", equalTo("ROLL_CALL_CLOSED"));
    tick(USER1, first, user3, false).statusCode(409).body("code", equalTo("ROLL_CALL_CLOSED"));
    as(getAccessToken(USER1)).when().get(base()).then().body("groups[0].rollCall", nullValue());
    assertEquals(1, ticked());

    teamPut(USER1, true).statusCode(200);
    read(USER4, first).statusCode(200).body(presentOf(user3), equalTo(true));
  }

  // ── Rights ─────────────────────────────────────────────────────────────────

  @Test
  void theCapitaine_callsTheirOwnGroupOnly() {
    read(USER4, first)
        .statusCode(200)
        .header("Cache-Control", "private, no-store")
        .body("people.user.id", contains(id(user3), id(user4)))
        .body("people.present", contains(false, false))
        .body("presentCount", equalTo(0))
        .body("closesAt", notNullValue());
    tick(USER4, first, user3, true)
        .statusCode(200)
        .body(presentOf(user3), equalTo(true))
        .body(presentOf(user4), equalTo(false))
        .body("presentCount", equalTo(1));
    read(USER4, second).statusCode(403).body(not(containsString(user2.getDisplayName())));
    tick(USER4, second, user2, true).statusCode(403);
    assertEquals(1, ticked());
  }

  @Test
  void organizersAdminsAndThePlatform_callEveryGroup() {
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    tick(USER2, first, user3, true).statusCode(200);
    tick(USER1, second, user2, true).statusCode(200);
    as(testTokens.site(platform))
        .when()
        .get(path(second))
        .then()
        .statusCode(200)
        .body(presentOf(user2), equalTo(true));
    as(testTokens.site(platform))
        .body(marks(List.of(mark(id(user4), true))))
        .when()
        .patch(path(first))
        .then()
        .statusCode(200)
        .body("presentCount", equalTo(2));
  }

  @Test
  void membersOutsidersAndVisitors_seeNoName_evenWhenTicked() {
    tick(USER1, first, user3, true).statusCode(200);
    dataService.addUserToTeam(user5, team1, TeamRole.MEMBER);
    // user3 is ticked, user5 a plain member; then user5 leaves the team.
    for (String user : List.of(USER3, USER5)) {
      read(user, first).statusCode(403).body(not(containsString("Test User")));
      tick(user, first, user3, false).statusCode(403).body(not(containsString("Test User")));
    }
    leaveTeam(user5);
    read(USER5, first).statusCode(403).body(not(containsString("Test User")));

    given().when().get(path(first)).then().statusCode(401);
    given()
        .contentType("application/json")
        .body(marks(List.of(mark(id(user3), false))))
        .when()
        .patch(path(first))
        .then()
        .statusCode(401);
    assertEquals(1, ticked());
  }

  @Test
  void aCapitaineWhoLeft_capitainesSwitchedOff_orTheRidesCreatorBackToMember_isRefused() {
    dataService.setTeamGroupToggles(team1, true, false);
    read(USER4, first).statusCode(403);
    dataService.setTeamGroupToggles(team1, true, true);
    leaveTeam(user4);
    read(USER4, first).statusCode(403);

    dataService.addUserToTeam(user5, team1, TeamRole.MEMBER);
    Ride own =
        dataService.createRide(
            team1, user5, "À moi", "a-moi", soon, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user5, own, "G");
    as(getAccessToken(USER5))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/a-moi/groups/" + id(group) + "/roll-call")
        .then()
        .statusCode(403);
  }

  @Test
  void applicationsAndDevices_areRefused_andToldNoWindow() {
    String app =
        testTokens.forApplication(
            user1,
            oauthClients.declare(user1, "App", "https://app.example.com/callback").getClientId(),
            EnumSet.allOf(OAuthScope.class));
    String device = testTokens.device(user1, "karoo");
    for (String token : List.of(app, device)) {
      as(token).when().get(path(first)).then().statusCode(403);
      as(token)
          .body(marks(List.of(mark(id(user3), true))))
          .when()
          .patch(path(first))
          .then()
          .statusCode(403);
    }
    as(app).when().get(base()).then().statusCode(200).body("groups[0].rollCall", nullValue());
    // A counter reads no ride detail at all.
    as(device).when().get(base()).then().statusCode(403);
    assertEquals(0, ticked());
  }

  @Test
  void aPrivateTeam_anotherSite_orAnotherRidesGroup_is404() {
    dataService.setTeamRollCall(team2, true);
    Ride hidden =
        dataService.createRide(
            team2, user2, "Secrète", "secrete", soon, Visibility.TEAM, Status.PUBLISHED);
    RideGroup theirs = dataService.createRideGroup(user2, hidden, "G");
    String secret =
        "/api/teams/" + team2Slug + "/rides/secrete/groups/" + id(theirs) + "/roll-call";

    var other = dataService.createDomain("autre.example.com", "Autre", "https://autre.example.com");
    User there = dataService.createUser(other, "there@example.com", "There");
    Team team = dataService.createTeam(other, there, "Ailleurs", "ailleurs", Visibility.PUBLIC);
    dataService.setTeamRollCall(team, true);
    Ride far =
        dataService.createRide(
            team, there, "Loin", "loin", soon, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup farGroup = dataService.createRideGroup(there, far, "G");
    String away = "/api/teams/ailleurs/rides/loin/groups/" + id(farGroup) + "/roll-call";

    for (var target : Map.of(secret, USER5, away, USER1).entrySet()) {
      String token = getAccessToken(target.getValue());
      as(token).when().get(target.getKey()).then().statusCode(404);
      as(token)
          .body(marks(List.of(mark(id(user3), true))))
          .when()
          .patch(target.getKey())
          .then()
          .statusCode(404);
    }
    // Nor through a ride of this site.
    read(USER1, farGroup).statusCode(404);
    read(USER1, theirs).statusCode(404);
  }

  // ── When ───────────────────────────────────────────────────────────────────

  @Test
  void itOpensThreeHoursBefore_andClosesThirtyDaysAfter_groupByGroup() {
    start(first, Instant.now().plus(3, ChronoUnit.HOURS).plus(1, ChronoUnit.MINUTES));
    read(USER1, first).statusCode(409).body("code", equalTo("ROLL_CALL_CLOSED"));
    tick(USER1, first, user3, true).statusCode(409);
    // The other group keeps its own hour.
    read(USER1, second).statusCode(200);

    start(first, Instant.now().plus(3, ChronoUnit.HOURS).minus(1, ChronoUnit.MINUTES));
    read(USER1, first).statusCode(200);
    start(first, Instant.now().minus(1, ChronoUnit.HOURS));
    read(USER1, first).statusCode(200);
    start(first, Instant.now().minus(30, ChronoUnit.DAYS).plus(1, ChronoUnit.MINUTES));
    read(USER1, first).statusCode(200);
    start(first, Instant.now().minus(30, ChronoUnit.DAYS).minus(1, ChronoUnit.MINUTES));
    read(USER1, first).statusCode(409);
    tick(USER1, first, user3, true).statusCode(409);
    assertEquals(0, ticked());
  }

  @Test
  void aRideOfAnotherZone_isOpenByTheInstant() {
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(Ride.class, ride.getId()).setTimezone("Pacific/Auckland"));
    tick(USER1, first, user3, true).statusCode(200).body("presentCount", equalTo(1));
  }

  @Test
  void aRideCancelledDraftOrTrashed_isClosed() {
    for (Status status : List.of(Status.CANCELLED, Status.DRAFT)) {
      status(status, false);
      read(USER1, first).statusCode(409).body("code", equalTo("ROLL_CALL_CLOSED"));
      tick(USER1, first, user3, true).statusCode(409);
    }
    // In the bin: an administrator still finds it, closed; the platform does not find it.
    status(Status.PUBLISHED, true);
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    read(USER1, first).statusCode(409).body("code", equalTo("ROLL_CALL_CLOSED"));
    tick(USER1, first, user3, true).statusCode(409);
    read(USER3, first).statusCode(404);
    as(testTokens.site(platform)).when().get(path(first)).then().statusCode(404);
    assertEquals(0, ticked());
  }

  // ── Ticking ────────────────────────────────────────────────────────────────

  @Test
  void tickingTwice_keepsTheFirstTime_andTwoCallersBothCount() {
    tick(USER4, first, user3, true).statusCode(200);
    Instant firstTime = presentAt(first, user3);
    assertNotNull(firstTime);
    tick(USER1, first, user3, true).statusCode(200);
    assertEquals(firstTime, presentAt(first, user3));

    // Another caller, another name: the first tick stays.
    tick(USER2, first, user4, true)
        .statusCode(200)
        .body("people.present", contains(true, true))
        .body("presentCount", equalTo(2));
    tick(USER4, first, user3, false)
        .statusCode(200)
        .body(presentOf(user3), equalTo(false))
        .body(presentOf(user4), equalTo(true));
    assertNull(presentAt(first, user3));
  }

  @Test
  void someoneNotInTheGroup_isIgnored() {
    for (User who : List.of(user2, user5)) {
      tick(USER1, first, who, true)
          .statusCode(200)
          .body("people.user.id", contains(id(user3), id(user4)))
          .body("presentCount", equalTo(0));
    }
    assertEquals(0, ticked());
    assertEquals(3, registrations());
  }

  @Test
  void noMark_tooMany_aDoubleOrABadId_orNoBody_is400() {
    List<Map<String, Object>> many = new ArrayList<>();
    for (int i = 0; i < 201; i++) {
      many.add(mark(TsidUtils.toString(1000L + i), true));
    }
    for (Object body :
        List.of(
            marks(List.of()),
            marks(many),
            marks(List.of(mark(id(user3), true), mark(id(user3), false))),
            marks(List.of(mark("pas un id", true))),
            marks(List.of(mark("", true))),
            new HashMap<>())) {
      as(getAccessToken(USER1)).body(body).when().patch(path(first)).then().statusCode(400);
    }
    as(getAccessToken(USER1)).when().patch(path(first)).then().statusCode(400);
    assertEquals(0, ticked());

    as(getAccessToken(USER1))
        .body(marks(many.subList(0, 200)))
        .when()
        .patch(path(first))
        .then()
        .statusCode(200);
  }

  // ── What takes the tick away, and what does not ────────────────────────────

  @Test
  void leavingOrSwitching_takesTheTickWithTheRegistration() {
    tick(USER1, first, user3, true).statusCode(200);
    tick(USER1, first, user4, true).statusCode(200);
    as(getAccessToken(USER3))
        .when()
        .post(base() + "/groups/" + id(first) + "/leave")
        .then()
        .statusCode(204);
    as(getAccessToken(USER4))
        .when()
        .post(base() + "/groups/" + id(second) + "/switch")
        .then()
        .statusCode(201);
    assertEquals(0, ticked());
    read(USER1, first).body("people", empty());
    read(USER1, second).body(presentOf(user4), equalTo(false));
  }

  private static GroupRequest group(RideGroup group) {
    return GroupRequest.builder().id(id(group)).name(group.getName()).build();
  }

  private void saveRide(List<GroupRequest> groups) {
    RideRequest request =
        new RideRequest(
            "Sortie renommée",
            new MediaDto("Texte", null),
            EventDateTime.local(LocalDateTime.now().plusHours(1).truncatedTo(ChronoUnit.MINUTES)),
            Status.PUBLISHED,
            Visibility.PUBLIC,
            null,
            null,
            null,
            groups,
            null);
    as(getAccessToken(USER1)).body(request).when().put(base()).then().statusCode(200);
  }

  /** A ride update from an app that knows nothing of the roll call names no tick. */
  @Test
  void savingTheRide_keepsTheTicks_andARemovedGroupTakesItsOwn() {
    tick(USER1, first, user3, true).statusCode(200);
    tick(USER1, second, user2, true).statusCode(200);
    Instant tickedAt = presentAt(first, user3);

    saveRide(List.of(group(first), group(second)));
    assertEquals(tickedAt, presentAt(first, user3));
    assertEquals(2, ticked());

    saveRide(List.of(group(first)));
    assertEquals(1, ticked());
  }

  @Test
  void aRideMovedByAWeek_dropsTheOldTick_butAnHourEitherWayKeepsIt() {
    tick(USER1, first, user3, true).statusCode(200);
    for (long hours : new long[] {0, 2}) {
      start(first, soon.plus(hours, ChronoUnit.HOURS));
      sweep.purge(Instant.now());
      read(USER1, first).body(presentOf(user3), equalTo(true));
    }

    // Ticked five hours before the group's present start: made for another date.
    start(first, Instant.now().plus(1, ChronoUnit.HOURS));
    dataService.setPresentAt(of3, Instant.now().minus(7, ChronoUnit.DAYS));
    read(USER1, first)
        .statusCode(200)
        .body(presentOf(user3), equalTo(false))
        .body("presentCount", equalTo(0));
    // Ticked again, it takes the time of now.
    tick(USER1, first, user3, true).statusCode(200).body(presentOf(user3), equalTo(true));
    assertEquals(0, ChronoUnit.HOURS.between(presentAt(first, user3), Instant.now()));

    start(first, Instant.now().plus(7, ChronoUnit.DAYS));
    read(USER1, first).statusCode(409);
    sweep.purge(Instant.now());
    assertEquals(0, ticked());
  }

  // ── Erasure ────────────────────────────────────────────────────────────────

  @Test
  void theSweep_keeps29Days_andErases31_theSettingOffIncluded() {
    Instant left = Instant.now().minus(29, ChronoUnit.DAYS);
    start(first, left);
    dataService.setPresentAt(of3, left);
    Instant older = Instant.now().minus(31, ChronoUnit.DAYS);
    start(second, older);
    Ride other =
        dataService.createRide(
            team1, user1, "Autre", "autre", older, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user1, other, "G");
    dataService.setPresentAt(dataService.createParticipation(group, user3), older);
    dataService.setTeamRollCall(team1, false);

    sweep.purge(Instant.now());
    sweep.purge(Instant.now());

    assertNotNull(presentAt(first, user3));
    assertNull(presentAt(group, user3));
    assertEquals(1, ticked());
    assertEquals(4, registrations());
  }

  /** An account deleted by a release that did not know the column. */
  @Test
  void theSweep_erasesTheTickOfADeletedAccount_andTheListLeavesItOut() {
    dataService.setPresentAt(of3, Instant.now());
    dataService.setPresentAt(of4, Instant.now());
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(User.class, user3.getId()).setDeleted(true));

    read(USER1, first).body("people.user.id", contains(id(user4))).body("presentCount", equalTo(1));
    tick(USER1, first, user3, true).statusCode(200);
    sweep.purge(Instant.now());
    assertNull(presentAt(first, user3));
    assertNotNull(presentAt(first, user4));
  }

  // ── Where it shows, and where it does not ──────────────────────────────────

  @Test
  void theDetail_givesTheWindowToWhoMayCall_andNobodyElse() {
    Instant opensAt =
        QuarkusTransaction.requiringNew()
            .call(() -> em.find(RideGroup.class, first.getId()).getStartAt())
            .minus(3, ChronoUnit.HOURS);
    as(getAccessToken(USER4))
        .when()
        .get(base())
        .then()
        .body("groups[0].rollCall.opensAt", equalTo(opensAt.toString()))
        .body("groups[0].rollCall.closesAt", notNullValue())
        .body("groups[1].rollCall", nullValue());
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    for (String token : List.of(getAccessToken(USER2), testTokens.site(platform))) {
      as(token)
          .when()
          .get(base())
          .then()
          .body("groups[0].rollCall", notNullValue())
          .body("groups[1].rollCall", notNullValue());
    }
    for (String user : List.of(USER3, USER5)) {
      as(getAccessToken(user))
          .when()
          .get(base())
          .then()
          .statusCode(200)
          .body("groups[0].rollCall", nullValue())
          .body("groups[1].rollCall", nullValue());
    }
    given().when().get(base()).then().body("groups[0].rollCall", nullValue());

    status(Status.CANCELLED, false);
    as(getAccessToken(USER1)).when().get(base()).then().body("groups[0].rollCall", nullValue());
  }

  @Test
  void aTick_showsNowhereElse() {
    tick(USER1, first, user3, true).statusCode(200);
    for (String user : List.of(USER1, USER3)) {
      for (String path :
          List.of(
              base(),
              base() + "/participants",
              "/api/teams/" + team1Slug + "/publications",
              "/api/publications",
              base() + "/ics")) {
        String body =
            as(getAccessToken(user)).when().get(path).then().statusCode(200).extract().asString();
        for (String word : List.of("presentAt", "\"present\"", "presentCount")) {
          assertEquals(-1, body.indexOf(word), path + " " + body);
        }
      }
    }
    // A list row carries the joined group, never its window.
    as(getAccessToken(USER4))
        .when()
        .get("/api/teams/" + team1Slug + "/publications")
        .then()
        .body("publications[0].registeredGroup.name", equalTo("G1"))
        .body("publications[0].registeredGroup.rollCall", nullValue());
  }

  @Test
  void aTick_sendsNoSignal_norNotification() {
    long events = events();
    tick(USER1, first, user3, true).statusCode(200);
    tick(USER1, first, user3, false).statusCode(200);
    verify(hub, after(3_000).never()).dispatch(any());
    assertEquals(events, events());
  }

  private long events() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            em.createQuery("select count(e) from NotificationEventEntry e", Long.class)
                .getSingleResult());
  }
}

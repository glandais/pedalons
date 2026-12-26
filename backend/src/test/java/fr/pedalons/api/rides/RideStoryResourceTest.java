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
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.moderation.ContentReport;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.ride.RideGroup;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.EventDateTime;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.moderation.request.ReportRequest;
import fr.pedalons.dto.rides.request.GroupRequest;
import fr.pedalons.dto.rides.request.RideRequest;
import fr.pedalons.dto.ridetemplates.request.RideSeriesRequest;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.Status;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.moderation.ContentReportRepository;
import fr.pedalons.repository.ride.RideGroupStoryRepository;
import fr.pedalons.repository.weather.WeatherNeedRepository;
import fr.pedalons.service.change.ChangeHub;
import fr.pedalons.service.change.ChangeNature;
import fr.pedalons.service.ride.RideDaySweep;
import fr.pedalons.service.user.AccountErasureService;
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
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * After the ride: who came and how it went, per group (docs/LEDGER_*.md API-347). team1 has user1
 * (admin, who created the ride), user2 (organizer), user3 (member) and user4 (member, capitaine of
 * the first group); user5 is not a member.
 */
@QuarkusTest
class RideStoryResourceTest extends AbstractResourceTest {

  private static final String TEXT = "Belle sortie, vent de face au retour.";

  @Inject RideGroupStoryRepository storyRepository;
  @Inject WeatherNeedRepository needRepository;
  @Inject ContentReportRepository reportRepository;
  @Inject AccountErasureService erasureService;
  @Inject RideDaySweep sweep;
  @Inject TestOAuthClients oauthClients;
  @Inject EntityManager em;

  @InjectSpy ChangeHub hub;

  private final Instant yesterday = Instant.now().minus(1, ChronoUnit.DAYS);

  private Ride ride;
  private RideGroup first;
  private RideGroup second;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    dataService.addUserToTeam(user4, team1, TeamRole.MEMBER);
    ride =
        dataService.createRide(
            team1, user1, "Sortie", "sortie", yesterday, Visibility.PUBLIC, Status.PUBLISHED);
    first = dataService.createRideGroup(user1, ride, "G1", 0);
    second = dataService.createRideGroup(user1, ride, "G2", 1);
    dataService.setRideGroupLeader(first, user4);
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

  private ValidatableResponse put(
      String user,
      RideGroup group,
      @Nullable String turnout,
      @Nullable String text,
      @Nullable Long expectedVersion) {
    return putAt(getAccessToken(user), "sortie", id(group), turnout, text, expectedVersion);
  }

  private ValidatableResponse putAt(
      String token,
      String slug,
      String groupId,
      @Nullable String turnout,
      @Nullable String text,
      @Nullable Long expectedVersion) {
    Map<String, Object> body = new HashMap<>();
    body.put("turnout", turnout);
    body.put("text", text);
    body.put("expectedVersion", expectedVersion);
    return as(token)
        .body(body)
        .when()
        .put("/api/teams/" + team1Slug + "/rides/" + slug + "/groups/" + groupId + "/story")
        .then();
  }

  /** A first write that must pass; its version. */
  private long write(String user, RideGroup group, String turnout, String text) {
    return put(user, group, turnout, text, null)
        .statusCode(200)
        .extract()
        .jsonPath()
        .getLong("story.version");
  }

  private ValidatableResponse stories(String user) {
    return as(getAccessToken(user))
        .when()
        .get("/api/teams/" + team1Slug + "/rides/sortie/stories")
        .then();
  }

  private static String storyOf(RideGroup group) {
    return "groups.find { it.groupId == '" + id(group) + "' }";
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

  private long count() {
    return QuarkusTransaction.requiringNew().call(() -> storyRepository.count());
  }

  private ValidatableResponse teamPut(@Nullable Boolean enableRideStories) {
    Map<String, Object> body = new HashMap<>();
    body.put("name", team1.getName());
    body.put("media", Map.of());
    body.put("visibility", "PUBLIC");
    body.put("enableTrips", true);
    body.put("enableAds", true);
    body.put("enablePosts", true);
    body.put("enableRides", true);
    body.put("enableRoutes", true);
    body.put("enableMemberDirectory", false);
    if (enableRideStories != null) {
      body.put("enableRideStories", enableRideStories);
    }
    return as(getAccessToken(USER1))
        .body(body)
        .when()
        .put("/api/teams/" + team1Slug)
        .then()
        .statusCode(200);
  }

  // ── Rights ─────────────────────────────────────────────────────────────────

  @Test
  void theCapitaine_writesTheirOwnGroupOnly() {
    put(USER4, first, " 12 environ ", "  " + TEXT + "  ", null)
        .statusCode(200)
        .body("groupId", equalTo(id(first)))
        .body("canEdit", equalTo(true))
        .body("story.turnout", equalTo("12 environ"))
        .body("story.text", equalTo(TEXT))
        .body("story.author.id", equalTo(id(user4)))
        .body("story.authorIsLeader", equalTo(true))
        .body("story.canReport", equalTo(false))
        .body("story.updatedAt", notNullValue());
    put(USER4, second, "3", null, null).statusCode(403);
    assertEquals(1, count());
  }

  @Test
  void theRidesCreator_backToMemberAndCapitaineOfNothing_isRefused() {
    dataService.addUserToTeam(user5, team1, TeamRole.MEMBER);
    Ride own =
        dataService.createRide(
            team1, user5, "À moi", "a-moi", yesterday, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user5, own, "G");
    putAt(getAccessToken(USER5), "a-moi", id(group), "3", null, null).statusCode(403);
  }

  @Test
  void organizersAdminsAndThePlatform_writeEveryGroup() {
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    long version =
        put(USER2, first, "1", null, null)
            .statusCode(200)
            .body("story.authorIsLeader", equalTo(false))
            .extract()
            .jsonPath()
            .getLong("story.version");
    put(USER1, first, "2", null, version)
        .statusCode(200)
        .body("story.author.id", equalTo(id(user1)))
        .body("story.authorIsLeader", equalTo(false));
    putAt(testTokens.site(platform), "sortie", id(second), "3", null, null)
        .statusCode(200)
        .body("story.authorIsLeader", equalTo(false));
    stories(USER3)
        .statusCode(200)
        .body(storyOf(first) + ".canEdit", equalTo(false))
        .body(storyOf(first) + ".story.canReport", equalTo(true));
  }

  @Test
  void membersRead_outsidersAndVisitorsDoNot() {
    write(USER4, first, "12", TEXT);

    stories(USER3)
        .statusCode(200)
        .body("groups.groupId", contains(id(first)))
        .body("groups[0].story.text", equalTo(TEXT));
    put(USER3, first, "1", null, 0L).statusCode(403);

    stories(USER5)
        .statusCode(403)
        .body(not(containsString("Test User")))
        .body(not(containsString(TEXT)));
    put(USER5, first, "1", null, null).statusCode(403).body(not(containsString("Test User")));

    given().when().get("/api/teams/" + team1Slug + "/rides/sortie/stories").then().statusCode(401);
    given()
        .contentType("application/json")
        .body(Map.of("turnout", "1"))
        .when()
        .put("/api/teams/" + team1Slug + "/rides/sortie/groups/" + id(first) + "/story")
        .then()
        .statusCode(401);
  }

  @Test
  void aCapitaineWhoLeft_orCapitainesSwitchedOff_isRefused() {
    dataService.setTeamGroupToggles(team1, true, false);
    put(USER4, first, "1", null, null).statusCode(403);
    dataService.setTeamGroupToggles(team1, true, true);

    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createStatement("delete from UserTeam u where u.user.id = :u")
                .setParameter("u", user4.getId())
                .execute());
    put(USER4, first, "1", null, null).statusCode(403);
    assertEquals(0, count());
  }

  // ── When ───────────────────────────────────────────────────────────────────

  @Test
  void aGroupStillToLeave_isClosedAndAbsent_whateverTheZone() {
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(Ride.class, ride.getId()).setTimezone("Pacific/Auckland"));
    start(second, Instant.now().plus(1, ChronoUnit.HOURS));
    start(first, Instant.now().minus(1, ChronoUnit.MINUTES));

    stories(USER1).statusCode(200).body("groups.groupId", contains(id(first)));
    put(USER1, second, "1", null, null).statusCode(409).body("code", equalTo("RIDE_STORY_CLOSED"));
    put(USER1, first, "1", null, null).statusCode(200);
  }

  @Test
  void aRideNotPublished_readsEmptyAndTakesNothing_thenGivesTheTextBack() {
    long version = write(USER1, first, "12", TEXT);
    for (Status status : List.of(Status.CANCELLED, Status.DRAFT)) {
      status(status, false);
      stories(USER1).statusCode(200).body("groups", empty());
      put(USER1, first, "1", null, version)
          .statusCode(409)
          .body("code", equalTo("RIDE_STORY_CLOSED"));
    }
    // In the bin: the ride is read by nobody but who may restore it.
    status(Status.PUBLISHED, true);
    put(USER3, first, "1", null, version).statusCode(404);
    status(Status.PUBLISHED, false);
    stories(USER3).statusCode(200).body("groups[0].story.text", equalTo(TEXT));
  }

  @Test
  void theSettingOff_readsEmptyAndTakesNothing_thenGivesTheTextBack() {
    long version = write(USER1, first, "12", TEXT);
    teamPut(false).body("enableRideStories", equalTo(false));
    stories(USER1).statusCode(200).body("groups", empty());
    put(USER1, first, "1", null, version)
        .statusCode(409)
        .body("code", equalTo("RIDE_STORY_CLOSED"));
    // The right is checked first.
    put(USER3, first, "1", null, version).statusCode(403);
    teamPut(true);
    stories(USER3).statusCode(200).body("groups[0].story.text", equalTo(TEXT));
  }

  @Test
  void aTeamUpdateWithoutTheSetting_leavesIt() {
    teamPut(null).body("enableRideStories", equalTo(true));
    teamPut(false);
    teamPut(null).body("enableRideStories", equalTo(false));

    Map<String, Object> body = new HashMap<>();
    body.put("name", "Nouvelle équipe");
    body.put("media", Map.of());
    body.put("visibility", "PUBLIC");
    for (String flag :
        List.of(
            "enableTrips",
            "enableAds",
            "enablePosts",
            "enableRides",
            "enableRoutes",
            "enableMemberDirectory")) {
      body.put(flag, true);
    }
    as(getAccessToken(USER1))
        .body(body)
        .when()
        .post("/api/teams")
        .then()
        .statusCode(201)
        .body("enableRideStories", equalTo(true));
  }

  // ── Saving the ride ────────────────────────────────────────────────────────

  private static GroupRequest group(RideGroup group, String name) {
    return GroupRequest.builder().id(id(group)).name(name).build();
  }

  private ValidatableResponse saveRide(List<GroupRequest> groups) {
    RideRequest request =
        new RideRequest(
            "Sortie renommée",
            new MediaDto("Texte", null),
            EventDateTime.local(LocalDateTime.now().minusDays(3).truncatedTo(ChronoUnit.MINUTES)),
            Status.PUBLISHED,
            Visibility.PUBLIC,
            null,
            null,
            null,
            groups,
            null);
    return as(getAccessToken(USER1))
        .body(request)
        .when()
        .put("/api/teams/" + team1Slug + "/rides/sortie")
        .then()
        .statusCode(200);
  }

  @Test
  void savingTheRide_keepsTheTexts_andARemovedGroupTakesItsOwn() {
    long version = write(USER1, first, "12", TEXT);
    write(USER1, second, "4", "Second");

    // Renamed, moved, groups swapped: nothing of the stories is in the request.
    saveRide(List.of(group(second, "B"), group(first, "A")));
    stories(USER3)
        .statusCode(200)
        .body("groups.groupId", contains(id(second), id(first)))
        .body(storyOf(first) + ".story.text", equalTo(TEXT))
        .body(storyOf(first) + ".story.version", equalTo(version));

    saveRide(List.of(group(first, "A")));
    assertEquals(1, count());
  }

  @Test
  void aPurgedRide_takesItsTexts() {
    write(USER1, first, "12", TEXT);
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    given()
        .auth()
        .oauth2(testTokens.site(platform))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/sortie")
        .then()
        .statusCode(204);
    given()
        .auth()
        .oauth2(testTokens.site(platform))
        .when()
        .delete("/api/teams/" + team1Slug + "/rides/sortie/permanent")
        .then()
        .statusCode(204);
    assertEquals(0, count());
  }

  // ── What is written ────────────────────────────────────────────────────────

  @Test
  void boundsBlanksAndFilteredTerms() {
    put(USER1, first, "x".repeat(121), null, null).statusCode(400);
    put(USER1, first, null, "x".repeat(2001), null).statusCode(400);
    put(USER1, first, null, "sale nègre", null)
        .statusCode(400)
        .body(containsString("CONTENT_REJECTED"));
    assertEquals(0, count());

    put(USER1, first, "   ", " \n ", null).statusCode(200).body("story", nullValue());
    assertEquals(0, count());

    long version =
        put(USER1, first, "x".repeat(120), "x".repeat(2000), null)
            .statusCode(200)
            .extract()
            .jsonPath()
            .getLong("story.version");
    version =
        put(USER1, first, "  ", TEXT, version)
            .statusCode(200)
            .body("story.turnout", nullValue())
            .extract()
            .jsonPath()
            .getLong("story.version");
    put(USER1, first, "", null, version).statusCode(200).body("story", nullValue());
    assertEquals(0, count());
  }

  @Test
  void aStaleVersion_changesNothing() {
    long version = write(USER4, first, "12", TEXT);
    for (Long stale : new Long[] {null, version + 7}) {
      put(USER1, first, "1", "Écrasé", stale)
          .statusCode(409)
          .body("code", equalTo("RIDE_STORY_CONFLICT"));
    }
    stories(USER3).body("groups[0].story.text", equalTo(TEXT));
    // A version for a text that is gone is stale too.
    put(USER1, second, "1", null, 0L).statusCode(409);
  }

  @Test
  void aTextEmptiedThenWrittenAgain_refusesTheOldVersion() {
    long old = write(USER4, first, "12", TEXT);
    put(USER4, first, null, null, old).statusCode(200);
    long rewritten = write(USER1, first, "3", "Nouveau");
    assertTrue(rewritten > old, rewritten + " after " + old);

    put(USER4, first, "12", "Périmé", old)
        .statusCode(409)
        .body("code", equalTo("RIDE_STORY_CONFLICT"));
    stories(USER3).body("groups[0].story.text", equalTo("Nouveau"));
    // An edit moves on from the seeded version.
    put(USER1, first, "3", "Retouché", rewritten)
        .statusCode(200)
        .body("story.version", equalTo(rewritten + 1));
  }

  @Test
  void aPutWithoutABody_is400() {
    as(getAccessToken(USER1))
        .when()
        .put("/api/teams/" + team1Slug + "/rides/sortie/groups/" + id(first) + "/story")
        .then()
        .statusCode(400);
  }

  @Test
  void aPrivateTeam_isNotReadNorWritten_fromOutside() {
    Ride hidden =
        dataService.createRide(
            team2, user2, "Secrète", "secrete", yesterday, Visibility.TEAM, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(user2, hidden, "G");
    String base = "/api/teams/" + team2Slug + "/rides/secrete";
    as(getAccessToken(USER5)).when().get(base + "/stories").then().statusCode(404);
    as(getAccessToken(USER5))
        .body(Map.of("turnout", "1"))
        .when()
        .put(base + "/groups/" + id(group) + "/story")
        .then()
        .statusCode(404);
    assertEquals(0, count());
  }

  /** A team, a ride gone and its text on another site. */
  private RideGroup elsewhere() {
    var other = dataService.createDomain("autre.example.com", "Autre", "https://autre.example.com");
    User there = dataService.createUser(other, "there@example.com", "There");
    Team team = dataService.createTeam(other, there, "Ailleurs", "ailleurs", Visibility.PUBLIC);
    Ride far =
        dataService.createRide(
            team, there, "Loin", "loin", yesterday, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup group = dataService.createRideGroup(there, far, "G");
    dataService.createRideStory(group, there, there, "1", "Ailleurs");
    return group;
  }

  @Test
  void aRideOfAnotherSite_is404() {
    RideGroup group = elsewhere();
    String base = "/api/teams/ailleurs/rides/loin";
    as(getAccessToken(USER1)).when().get(base + "/stories").then().statusCode(404);
    as(getAccessToken(USER1))
        .body(Map.of("turnout", "2"))
        .when()
        .put(base + "/groups/" + id(group) + "/story")
        .then()
        .statusCode(404);
    // Nor through a ride of this site.
    put(USER1, group, "2", null, null).statusCode(404);
  }

  @Test
  void thePlatform_onATrashedRide_findsNothingToReadOrWrite() {
    long version = write(USER1, first, "12", TEXT);
    User platform = dataService.createPlatformAdminUser("root@example.com", "Root");
    status(Status.PUBLISHED, true);
    String token = testTokens.site(platform);
    as(token)
        .when()
        .get("/api/teams/" + team1Slug + "/rides/sortie/stories")
        .then()
        .statusCode(404);
    putAt(token, "sortie", id(first), "1", null, version).statusCode(404);
    assertEquals(1, count());
  }

  @Test
  void anotherRidesGroup_is404() {
    Ride other =
        dataService.createRide(
            team1, user1, "Autre", "autre", yesterday, Visibility.PUBLIC, Status.PUBLISHED);
    RideGroup elsewhere = dataService.createRideGroup(user1, other, "G");
    put(USER1, elsewhere, "1", null, null).statusCode(404);
  }

  @Test
  void aBlockedPersonsText_isLeftOut_exceptForWhoMayReplaceIt() {
    write(USER4, first, "12", TEXT);
    dataService.createBlock(user3, user4);
    dataService.createBlock(user2, user4);
    stories(USER3).statusCode(200).body("groups", empty());
    stories(USER2).statusCode(200).body(storyOf(first) + ".story.text", equalTo(TEXT));
  }

  @Test
  void applicationsAndDevices_areRefused() {
    String app =
        testTokens.forApplication(
            user1,
            oauthClients.declare(user1, "App", "https://app.example.com/callback").getClientId(),
            EnumSet.allOf(OAuthScope.class));
    String device = testTokens.device(user1, "karoo");
    for (String token : List.of(app, device)) {
      as(token)
          .when()
          .get("/api/teams/" + team1Slug + "/rides/sortie/stories")
          .then()
          .statusCode(403);
      putAt(token, "sortie", id(first), "1", null, null).statusCode(403);
    }
    assertEquals(0, count());
  }

  // ── Reports ────────────────────────────────────────────────────────────────

  private ValidatableResponse report(
      String user, User target, RideGroup group, @Nullable String notificationId) {
    return as(getAccessToken(user))
        .body(
            new ReportRequest(
                team1Slug,
                ReportTargetType.MEMBER,
                id(target),
                ReportReason.HARASSMENT,
                null,
                notificationId,
                null,
                id(group)))
        .when()
        .post("/api/reports")
        .then();
  }

  private List<ContentReport> reports() {
    return QuarkusTransaction.requiringNew().call(() -> reportRepository.listAll());
  }

  @Test
  void aReport_quotesTheText_ofItsLastWriterOnly() {
    write(USER4, first, "12", TEXT);

    report(USER5, user4, first, null).statusCode(404);
    report(USER3, user2, first, null).statusCode(404);
    report(USER3, user4, second, null).statusCode(404);
    report(USER4, user4, first, null).statusCode(400).body("code", equalTo("REPORT_SELF"));
    report(USER3, user4, first, "0h4a8xzk8jv80").statusCode(400);
    as(testTokens.device(user3, "karoo"))
        .body(
            new ReportRequest(
                team1Slug,
                ReportTargetType.MEMBER,
                id(user4),
                ReportReason.HARASSMENT,
                null,
                null,
                null,
                id(first)))
        .when()
        .post("/api/reports")
        .then()
        .statusCode(org.hamcrest.Matchers.anyOf(equalTo(403), equalTo(404)));
    assertTrue(reports().isEmpty());

    // The author left the team since.
    QuarkusTransaction.requiringNew()
        .run(() ->
            em.createStatement("delete from UserTeam u where u.user.id = :u")
                .setParameter("u", user4.getId())
                .execute());
    report(USER3, user4, first, null).statusCode(204);
    ContentReport filed = reports().getFirst();
    assertEquals("Test User 4 — Sortie, G1 — 12 — " + TEXT, filed.getExcerpt());
    assertFalse(filed.isAdminOnly());
  }

  @Test
  void aReport_keepsTheWholeText() {
    String turnout = "t".repeat(120);
    String text = "x".repeat(1999) + "!";
    write(USER4, first, turnout, text);
    report(USER3, user4, first, null).statusCode(204);
    assertEquals(
        "Test User 4 — Sortie, G1 — " + turnout + " — " + text, reports().getFirst().getExcerpt());
  }

  @Test
  void aReport_isRefused_onAnotherTeamsGroup_orWithTheSettingOff_orBeforeTheGroupLeft() {
    Ride hidden =
        dataService.createRide(
            team2, user2, "Secrète", "secrete", yesterday, Visibility.TEAM, Status.PUBLISHED);
    RideGroup theirs = dataService.createRideGroup(user2, hidden, "G");
    dataService.createRideStory(theirs, user4, user4, "1", "Chez eux");
    report(USER3, user4, theirs, null).statusCode(404);
    report(USER3, user4, elsewhere(), null).statusCode(404);

    write(USER4, first, "12", TEXT);
    teamPut(false);
    report(USER3, user4, first, null).statusCode(404);
    teamPut(true);
    start(first, Instant.now().plus(1, ChronoUnit.HOURS));
    report(USER3, user4, first, null).statusCode(404);
    assertTrue(reports().isEmpty());
  }

  // ── Erasure ────────────────────────────────────────────────────────────────

  @Test
  void erasure_takesTheTextsWrittenFirstOrLast() {
    // first: started by user4, rewritten by user2. second: by user1 alone.
    long version = write(USER4, first, "12", TEXT);
    put(USER2, first, "13", TEXT, version).statusCode(200);
    write(USER1, second, "4", "Second");

    erasureService.eraseById(user4.getId());
    stories(USER3).body("groups.groupId", contains(id(second)));
    assertEquals(1, count());

    write(USER1, first, "1", "Nouveau");
    erasureService.eraseById(user1.getId());
    assertEquals(0, count());
  }

  @Test
  void erasure_ofTheLastWriter_takesTheTextToo() {
    long version = write(USER4, first, "12", TEXT);
    put(USER2, first, "13", TEXT, version).statusCode(200);
    write(USER1, second, "4", "Second");
    erasureService.eraseById(user2.getId());
    assertEquals(1, count());
  }

  @Test
  void theSweep_takesTheTextsOfDeletedAccounts_andKeepsTheOthers() {
    write(USER4, first, "12", TEXT);
    write(USER1, second, "4", "Second");
    // Deleted by a release that did not know the table.
    QuarkusTransaction.requiringNew()
        .run(() -> em.find(User.class, user4.getId()).setDeleted(true));
    stories(USER3).body("groups.groupId", contains(id(second)));
    assertEquals(2, count());
    sweep.purge(Instant.now());
    sweep.purge(Instant.now());
    assertEquals(1, count());
  }

  // ── Signals, and what stays as it was ──────────────────────────────────────

  @Test
  void aWrite_signalsStory_andKeepsTheWeatherNeeds() {
    QuarkusTransaction.requiringNew()
        .run(() ->
            needRepository.upsertIfChanged(
                ride.getId(), List.of(1L), yesterday, yesterday.plusSeconds(3600), Instant.now()));
    write(USER1, first, "12", TEXT);
    verify(hub, timeout(10_000))
        .dispatch(argThat(n -> n.natures().equals(java.util.Set.of(ChangeNature.STORY))));
    assertNotNull(
        QuarkusTransaction.requiringNew().call(() -> needRepository.findById(ride.getId())));
  }

  @Test
  void ridesMadeFromATemplate_carryNoText() {
    write(USER1, first, "12", TEXT);
    var template = dataService.createRideTemplate(team1, user1, "Dimanche", "dimanche");
    as(getAccessToken(USER1))
        .body(
            new RideSeriesRequest(
                List.of(
                    EventDateTime.local(
                        LocalDateTime.now().plusDays(7).truncatedTo(ChronoUnit.MINUTES)))))
        .when()
        .post("/api/teams/" + team1Slug + "/ride-templates/" + template.getSlug() + "/rides")
        .then()
        .statusCode(201);
    assertEquals(1, count());
  }
}

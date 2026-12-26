package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.notification.NotificationEventEntry;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.moderation.request.ReportRequest;
import fr.pedalons.dto.teams.request.TeamRequest;
import fr.pedalons.enums.JoinRequestStatus;
import fr.pedalons.enums.NotificationChannel;
import fr.pedalons.enums.NotificationEventStatus;
import fr.pedalons.enums.NotificationType;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.ReportReason;
import fr.pedalons.enums.ReportTargetType;
import fr.pedalons.enums.TeamRole;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.user.AccountErasureService;
import fr.pedalons.util.NotificationTestData;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Requests to join a team (docs/LEDGER_*.md API-341).
 *
 * <p>Fixture: on {@code team1}, public and here not joinable, user1 is ADMIN, user2 ORGANIZER,
 * user3 MEMBER; user4 and user5 are not members. {@code team2} is private, same members.
 */
@QuarkusTest
class TeamJoinRequestResourceTest extends AbstractResourceTest {

  private static final String MESSAGE = "Je roule le dimanche";

  @Inject NotificationTestData notifications;
  @Inject AccountErasureService erasureService;

  @BeforeEach
  void setUpTest() {
    setUp();
    dataService.setTeamJoinable(team1, false);
  }

  // ---------------------------------------------------------------- helpers

  private ValidatableResponse call(
      @Nullable String userName, String method, String path, @Nullable Object body) {
    var spec = given().contentType(ContentType.JSON);
    if (userName != null) {
      spec = spec.auth().oauth2(getAccessToken(userName));
    }
    if (body != null) {
      spec = spec.body(body);
    }
    return spec.when().request(method, path).then();
  }

  private static String base(String slug) {
    return "/api/teams/" + slug + "/join-requests";
  }

  private ValidatableResponse ask(String userName, String slug, @Nullable String message) {
    return call(userName, "POST", base(slug), message == null ? null : Map.of("message", message));
  }

  private ValidatableResponse ask(String userName) {
    return ask(userName, team1Slug, MESSAGE);
  }

  private ValidatableResponse withdraw(String userName) {
    return call(userName, "DELETE", base(team1Slug) + "/mine", null);
  }

  private ValidatableResponse list(@Nullable String userName) {
    return call(userName, "GET", base(team1Slug), null);
  }

  private ValidatableResponse accept(@Nullable String userName, String id) {
    return call(userName, "POST", base(team1Slug) + "/" + id + "/accept", null);
  }

  private ValidatableResponse decline(@Nullable String userName, String id) {
    return call(userName, "POST", base(team1Slug) + "/" + id + "/decline", null);
  }

  private ValidatableResponse team(String userName) {
    return call(userName, "GET", "/api/teams/" + team1Slug, null).statusCode(200);
  }

  private String pendingId() {
    return list(USER1).statusCode(200).extract().path("requests[0].id");
  }

  private ValidatableResponse inbox(String userName) {
    return call(userName, "GET", "/api/notifications", null).statusCode(200);
  }

  private long unread(String userName) {
    return ((Number) inbox(userName).extract().path("unreadCount")).longValue();
  }

  private String platform() {
    dataService.createPlatformAdminUser("platform@example.com", "Platform");
    return "platform";
  }

  // ---------------------------------------------------------------- asking

  @Test
  void asking_aVisibleClosedTeam_isPending_andShowsOnTheTeam() {
    team(USER4).body("joinRequest", nullValue());

    ask(USER4)
        .statusCode(200)
        .body("status", equalTo("PENDING"))
        .body("createdAt", notNullValue())
        .body("retryAt", nullValue());

    team(USER4).body("joinRequest.status", equalTo("PENDING"));
    team(USER5).body("joinRequest", nullValue());
    team(USER1).body("joinRequest", nullValue());
    // Never in a listing.
    call(USER4, "GET", "/api/teams", null)
        .statusCode(200)
        .body("teams[0].joinRequest", nullValue());
  }

  @Test
  void asking_anUnlistedClosedTeam_isAccepted() {
    dataService.setTeamVisibility(team1, Visibility.PUBLIC_UNLISTED);

    ask(USER4).statusCode(200).body("status", equalTo("PENDING"));
  }

  @Test
  void aPrivateTeam_answersAnOutsiderAsAnUnknownSlug() {
    for (String method : List.of("POST", "DELETE")) {
      String suffix = method.equals("DELETE") ? "/mine" : "";
      Map<String, Object> hidden = errorBody(method, base(team2Slug) + suffix);
      Map<String, Object> unknown = errorBody(method, base("no-such-team") + suffix);
      assertEquals(
          unknown.toString().replace("no-such-team", team2Slug), hidden.toString(), method);
    }
    assertTrue(dataService.joinRequests(team2).isEmpty());
  }

  private Map<String, Object> errorBody(String method, String path) {
    Map<String, Object> body =
        call(USER4, method, path, null).statusCode(404).extract().jsonPath().getMap("$");
    body.remove("timestamp");
    body.remove("traceId");
    body.remove("path");
    return body;
  }

  @Test
  void asking_isRefused_toAnOpenTeam_aMember_andAnonymous() {
    ask(USER3).statusCode(409).body("code", equalTo("ALREADY_MEMBER"));
    withdraw(USER3).statusCode(204);
    ask(USER2, team2Slug, null).statusCode(409).body("code", equalTo("ALREADY_MEMBER"));
    call(null, "POST", base(team1Slug), Map.of()).statusCode(401);
    call(null, "DELETE", base(team1Slug) + "/mine", null).statusCode(401);

    dataService.setTeamJoinable(team1, true);
    ask(USER4).statusCode(409).body("code", equalTo("TEAM_JOIN_REQUEST_NOT_NEEDED"));
    assertTrue(dataService.joinRequests(team1).isEmpty());
  }

  @Test
  void theMessage_isBounded_filtered_andBlankIsNone() {
    ask(USER4, team1Slug, "a".repeat(281)).statusCode(400);
    ask(USER4, team1Slug, "Sale pédé").statusCode(400);
    assertTrue(dataService.joinRequests(team1).isEmpty());

    ask(USER4, team1Slug, "   ").statusCode(200);
    assertNull(dataService.joinRequests(team1).getFirst().message());
    ask(USER5, team1Slug, "a".repeat(280)).statusCode(200);
  }

  @Test
  void askingTwice_keepsOneRequest_andTellsOnce() {
    String first = ask(USER4).statusCode(200).extract().path("createdAt");

    ask(USER4, team1Slug, "autre chose")
        .statusCode(200)
        .body("createdAt", notNullValue())
        .body("status", equalTo("PENDING"));

    assertNotNull(first);
    assertEquals(1, dataService.joinRequests(team1).size());
    assertEquals(MESSAGE, dataService.joinRequests(team1).getFirst().message());
    assertEquals(1, notifications.events().size());
    assertEquals(1, unread(USER1));
  }

  @Test
  void withdrawing_erasesTheMessage_andTheNotification_andAllowsAskingAgain() {
    ask(USER4).statusCode(200);
    assertEquals(1, unread(USER1));

    withdraw(USER4).statusCode(204);

    var row = dataService.joinRequests(team1).getFirst();
    assertEquals(JoinRequestStatus.WITHDRAWN, row.status());
    assertNull(row.message());
    assertNotNull(row.closedAt());
    // The name leaves the inbox, not only the unread count.
    inbox(USER1).body("items", hasSize(0));
    assertEquals(0, unread(USER1));
    assertTrue(notifications.eventEntries().isEmpty());
    assertEquals(0, notifications.notificationCount());
    list(USER1).statusCode(200).body("requests", hasSize(0)).body("total", equalTo(0));
    team(USER4).body("joinRequest", nullValue());
    withdraw(USER4).statusCode(204);
    ask(USER4).statusCode(200);
  }

  // ---------------------------------------------------------------- rights

  @Test
  void readingAndDeciding_areForAdministrators() {
    ask(USER4).statusCode(200);
    String id = pendingId();

    for (String userName : List.of(USER2, USER3, USER5, USER4)) {
      list(userName).statusCode(403);
      accept(userName, id).statusCode(403);
      decline(userName, id).statusCode(403);
    }
    list(null).statusCode(401);
    accept(null, id).statusCode(401);
    decline(null, id).statusCode(401);
    assertEquals(JoinRequestStatus.PENDING, dataService.joinRequests(team1).getFirst().status());

    String platform = platform();
    list(platform)
        .statusCode(200)
        .body("total", equalTo(1))
        .body("size", equalTo(50))
        .body("requests[0].user.displayName", equalTo("Test User 4"))
        .body("requests[0].message", equalTo(MESSAGE));
    accept(platform, id).statusCode(200);
  }

  @Test
  void applicationsAndDevices_areRefusedEverywhere() {
    ask(USER4).statusCode(200);
    String id = pendingId();
    for (User user : List.of(user1, user5)) {
      for (String token :
          List.of(
              testTokens.forApplication(user, "pdl_test", EnumSet.allOf(OAuthScope.class)),
              testTokens.device(user, "karoo"))) {
        for (List<String> endpoint :
            List.of(
                List.of("POST", ""),
                List.of("DELETE", "/mine"),
                List.of("GET", ""),
                List.of("POST", "/" + id + "/accept"),
                List.of("POST", "/" + id + "/decline"))) {
          given()
              .contentType(ContentType.JSON)
              .auth()
              .oauth2(token)
              .when()
              .request(endpoint.get(0), base(team1Slug) + endpoint.get(1))
              .then()
              .statusCode(403);
        }
      }
    }
    assertEquals(1, dataService.joinRequests(team1).size());
    assertEquals(JoinRequestStatus.PENDING, dataService.joinRequests(team1).getFirst().status());
  }

  // ---------------------------------------------------------------- deciding

  @Test
  void accepting_makesAMember_deletesTheRequest_andTellsThePersonWithoutAName() {
    ask(USER4).statusCode(200);
    String id = pendingId();

    accept(USER1, id).statusCode(200).body("role", equalTo("MEMBER"));

    assertTrue(dataService.joinRequests(team1).isEmpty());
    team(USER4).body("role", equalTo("MEMBER")).body("joinRequest", nullValue());
    assertEquals(0, unread(USER1));
    inbox(USER4)
        .body("items", hasSize(1))
        .body("items[0].type", equalTo("TEAM_INVITATION"))
        .body("items[0].changes", contains("JOIN_ACCEPTED"))
        .body("items[0].actorName", nullValue())
        .body("items[0].excerpt", nullValue());
  }

  @Test
  void aFullTeam_keepsTheRequestPending_exceptForThePlatform() {
    dataService.addFillerMembers(team1, "filler", 22);
    ask(USER4).statusCode(200);
    String id = pendingId();

    accept(USER1, id).statusCode(409).body("code", equalTo("TEAM_MEMBER_LIMIT_REACHED"));

    assertEquals(JoinRequestStatus.PENDING, dataService.joinRequests(team1).getFirst().status());
    assertEquals(1, unread(USER1));
    accept(platform(), id).statusCode(200);
  }

  @Test
  void declining_erasesTheMessage_delaysTheNextRequest_thenAllowsIt() {
    ask(USER4).statusCode(200);
    String id = pendingId();

    decline(USER1, id).statusCode(204);

    var row = dataService.joinRequests(team1).getFirst();
    assertEquals(JoinRequestStatus.DECLINED, row.status());
    assertNull(row.message());
    String retryAt =
        team(USER4)
            .body("joinRequest.status", equalTo("DECLINED"))
            .extract()
            .path("joinRequest.retryAt");
    assertTrue(Instant.parse(retryAt).isAfter(Instant.now().plus(Duration.ofDays(29))));
    ask(USER4).statusCode(409).body("code", equalTo("TEAM_JOIN_REQUEST_TOO_SOON"));
    // Nothing says who decided.
    inbox(USER4)
        .body("items[0].changes", contains("JOIN_DECLINED"))
        .body("items[0].actorName", nullValue())
        .body("items[0].actorId", nullValue());
    assertEquals(0, unread(USER1));

    dataService.ageJoinRequests(team1, Duration.ofDays(31));
    team(USER4).body("joinRequest", nullValue());
    ask(USER4).statusCode(200);
    team(USER4).body("joinRequest.status", equalTo("PENDING"));
  }

  @Test
  void deciding_aClosedOrForeignRequest_changesNothing() {
    ask(USER4).statusCode(200);
    String id = pendingId();
    Team other = dataService.createTeam(user1, "Other", "other", Visibility.PUBLIC);

    for (String action : List.of("/accept", "/decline")) {
      call(USER1, "POST", base("other") + "/" + id + action, null)
          .statusCode(409)
          .body("code", equalTo("TEAM_JOIN_REQUEST_CLOSED"));
    }
    assertEquals(JoinRequestStatus.PENDING, dataService.joinRequests(team1).getFirst().status());
    assertTrue(dataService.joinRequests(other).isEmpty());

    withdraw(USER4).statusCode(204);
    accept(USER1, id).statusCode(409).body("code", equalTo("TEAM_JOIN_REQUEST_CLOSED"));
    decline(USER1, id).statusCode(409).body("code", equalTo("TEAM_JOIN_REQUEST_CLOSED"));
    team(USER4).body("role", nullValue());
  }

  // ---------------------------------------------------------------- the other ways in

  private void assertSettled() {
    assertTrue(dataService.joinRequests(team1).isEmpty());
    assertEquals(0, unread(USER1));
  }

  @Test
  void joiningFreely_closesTheRequest() {
    ask(USER4).statusCode(200);
    dataService.setTeamJoinable(team1, true);
    // Opening the team does not drop the request.
    list(USER1).statusCode(200).body("total", equalTo(1));

    call(USER4, "POST", "/api/teams/" + team1Slug + "/members/join", null).statusCode(201);

    assertSettled();
  }

  @Test
  void joiningByLink_closesTheRequest() {
    ask(USER4).statusCode(200);
    String token = dataService.createInviteLink(team1, user1, Instant.now().plusSeconds(3600));

    call(USER4, "POST", "/api/invitations/link/join", Map.of("token", token)).statusCode(200);

    assertSettled();
  }

  @Test
  void acceptingAnInvitation_closesTheRequest() {
    dataService.markEmailVerified(user4);
    ask(USER4).statusCode(200);
    String token = dataService.createPendingInvitation(team1, user1, EMAIL4);

    call(USER4, "POST", "/api/invitations/accept", Map.of("token", token)).statusCode(200);

    assertSettled();
  }

  @Test
  void aDirectAddition_closesTheRequest() {
    ask(USER4).statusCode(200);

    call(
            platform(),
            "POST",
            "/api/teams/" + team1Slug + "/members",
            Map.of("userId", TsidUtils.toString(user4.getId()), "role", "MEMBER"))
        .statusCode(201);

    assertSettled();
  }

  @Test
  void aRequestOfSomeoneAlreadyIn_isNotListed_andAcceptingItAddsNothing() {
    Long id = dataService.createJoinRequest(team1, user3, "resté");

    list(USER1).statusCode(200).body("requests", hasSize(0)).body("total", equalTo(0));
    accept(USER1, TsidUtils.toString(id)).statusCode(200).body("role", equalTo("MEMBER"));

    assertTrue(dataService.joinRequests(team1).isEmpty());
    call(USER1, "GET", "/api/teams/" + team1Slug + "/members", null)
        .statusCode(200)
        .body("total", equalTo(3));
  }

  @Test
  void turningTheTeamPrivate_dropsThePendingRequests_andAnOldClientErasesNothing() {
    ask(USER4).statusCode(200);
    // A client that sends the whole team back without joinable.
    call(USER1, "PUT", "/api/teams/" + team1Slug, teamBody(Visibility.PUBLIC)).statusCode(200);
    team(USER1).body("joinable", equalTo(false));
    assertEquals(1, dataService.joinRequests(team1).size());

    call(USER1, "PUT", "/api/teams/" + team1Slug, teamBody(Visibility.TEAM)).statusCode(200);

    assertSettled();
    inbox(USER1).body("items", hasSize(0));
    assertTrue(notifications.eventEntries().isEmpty());
  }

  private static TeamRequest teamBody(Visibility visibility) {
    return new TeamRequest(
        "Team 1",
        MediaDto.builder().build(),
        visibility,
        true,
        true,
        true,
        true,
        true,
        false,
        null,
        null,
        null);
  }

  @Test
  void removingAMember_dropsAHiddenRequest() {
    dataService.createJoinRequest(team1, user3, "resté");

    call(
            USER1,
            "DELETE",
            "/api/teams/" + team1Slug + "/members/" + TsidUtils.toString(user3.getId()),
            null)
        .statusCode(204);

    assertTrue(dataService.joinRequests(team1).isEmpty());
    list(USER1).statusCode(200).body("total", equalTo(0));
  }

  @Test
  void leavingTheTeam_dropsAHiddenRequest() {
    dataService.createJoinRequest(team1, user3, "resté");

    call(USER3, "POST", "/api/teams/" + team1Slug + "/members/leave", null).statusCode(204);

    assertTrue(dataService.joinRequests(team1).isEmpty());
    list(USER1).statusCode(200).body("total", equalTo(0));
  }

  // ---------------------------------------------------------------- applications

  private String application(User user) {
    return testTokens.forApplication(user, "pdl_test", EnumSet.allOf(OAuthScope.class));
  }

  private ValidatableResponse with(
      String token, String method, String path, @Nullable Object body) {
    var spec = given().contentType(ContentType.JSON).auth().oauth2(token);
    if (body != null) {
      spec = spec.body(body);
    }
    return spec.when().request(method, path).then();
  }

  @Test
  void anApplication_isNotToldOfTheRequestOfItsMember() {
    ask(USER4).statusCode(200);

    with(application(user4), "GET", "/api/teams/" + team1Slug, null)
        .statusCode(200)
        .body("joinRequest", nullValue());
    team(USER4).body("joinRequest.status", equalTo("PENDING"));
  }

  @Test
  void anApplicationOfAnAdministrator_doesNotReadWhoAsks() {
    ask(USER4).statusCode(200);
    String token = application(user1);

    with(token, "GET", "/api/notifications", null)
        .statusCode(200)
        .body("items", hasSize(0))
        .body("total", equalTo(0))
        .body("unreadCount", equalTo(0));
    with(token, "GET", "/api/notifications?unreadOnly=true", null)
        .statusCode(200)
        .body("items", hasSize(0))
        .body("total", equalTo(0));
    with(token, "GET", "/api/notifications/unread-count", null)
        .statusCode(200)
        .body("count", equalTo(0));
    inbox(USER1).body("items", hasSize(1)).body("unreadCount", equalTo(1));
  }

  @Test
  void anApplication_stillReadsTheAnswerToItsMember() {
    ask(USER4).statusCode(200);
    decline(USER1, pendingId()).statusCode(204);

    with(application(user4), "GET", "/api/notifications", null)
        .statusCode(200)
        .body("items", hasSize(1))
        .body("items[0].changes", contains("JOIN_DECLINED"))
        .body("unreadCount", equalTo(1));
  }

  // ---------------------------------------------------------------- limits

  @Test
  void theEleventhRequestInADay_isRefused_withdrawnOnesIncluded() {
    for (int i = 0; i < 10; i++) {
      ask(USER4).statusCode(200);
      withdraw(USER4).statusCode(204);
    }

    ask(USER4)
        .statusCode(429)
        .header("Retry-After", "86400")
        .body("code", equalTo("TEAM_JOIN_REQUEST_RATE_LIMITED"));
    ask(USER5).statusCode(200);
  }

  // ---------------------------------------------------------------- notifications

  @Test
  void theNotification_reachesAdministratorsOnly_withoutTheMessage_norEmailNorWebhook() {
    String platform = platform();
    dataService.addUserToTeam(user5, team1, TeamRole.ADMIN);

    ask(USER4).statusCode(200);

    for (String admin : List.of(USER1, USER5)) {
      inbox(admin)
          .body("items", hasSize(1))
          .body("items[0].type", equalTo("TEAM_INVITATION"))
          .body("items[0].subjectType", equalTo("TEAM"))
          .body("items[0].changes", contains("JOIN_REQUESTED"))
          .body("items[0].actorName", equalTo("Test User 4"))
          .body("items[0].excerpt", nullValue());
    }
    for (String other : List.of(USER2, USER3, platform)) {
      inbox(other).body("items", hasSize(0));
    }
    assertTrue(
        notifications.deliveriesFor(user1).stream()
            .noneMatch(d -> d.getChannel() == NotificationChannel.EMAIL));
    assertTrue(notifications.webhookDeliveryStatuses().isEmpty());
    NotificationEventEntry event = notifications.eventEntries().getFirst();
    assertEquals(NotificationType.TEAM_INVITATION, event.getType());
    assertEquals(NotificationEventStatus.DONE, event.getStatus());
    assertNull(event.getExcerpt());
    assertFalse(event.getPayload().toString().contains(MESSAGE));
  }

  // ---------------------------------------------------------------- reports

  private ValidatableResponse report(String userName, User target, @Nullable String joinRequestId) {
    return call(
        userName,
        "POST",
        "/api/reports",
        new ReportRequest(
            team1Slug,
            ReportTargetType.MEMBER,
            TsidUtils.toString(target.getId()),
            ReportReason.HARASSMENT,
            null,
            null,
            joinRequestId));
  }

  private ValidatableResponse queue(String userName) {
    return call(userName, "GET", "/api/teams/" + team1Slug + "/reports", null).statusCode(200);
  }

  private ValidatableResponse dismiss(String userName, User target) {
    return call(
        userName,
        "POST",
        "/api/teams/" + team1Slug + "/reports/resolve",
        Map.of(
            "targetType",
            "MEMBER",
            "targetId",
            TsidUtils.toString(target.getId()),
            "action",
            "DISMISS"));
  }

  @Test
  void aReportOfARequest_isSeenByAdministratorsOnly() {
    User platformAdmin = dataService.createPlatformAdminUser("platform@example.com", "Platform");
    String platform = "platform";
    dataService.addUserToTeam(user5, team1, TeamRole.ADMIN);
    ask(USER4).statusCode(200);
    String id = pendingId();

    report(USER2, user4, id).statusCode(404);
    report(USER3, user4, id).statusCode(404);
    report(USER1, user5, id).statusCode(404);
    report(USER1, user4, id).statusCode(204);

    queue(USER1)
        .body("items", hasSize(1))
        .body("items[0].excerpt", equalTo("Test User 4 — " + MESSAGE));
    queue(USER2).body("items", hasSize(0));
    queue(platform).body("items", hasSize(1));
    assertEquals(0, dashboardReports(USER2));
    assertEquals(1, dashboardReports(USER1));
    drain();
    assertTrue(notifications.notificationTypesFor(user2).isEmpty(), "an organizer is not told");
    // Silence for the organizer means something only if the others were told.
    assertTrue(
        notifications.notificationTypesFor(user5).contains(NotificationType.CONTENT_REPORTED));
    assertTrue(
        notifications
            .notificationTypesFor(platformAdmin)
            .contains(NotificationType.CONTENT_REPORTED));
    dismiss(USER2, user4).statusCode(404);
    queue(USER1).body("items", hasSize(1));
    dismiss(USER1, user4).statusCode(204);
    queue(USER2).body("items", hasSize(0));
    call(USER2, "GET", "/api/teams/" + team1Slug + "/reports?status=RESOLVED", null)
        .statusCode(200)
        .body("items", hasSize(0));
    call(USER1, "GET", "/api/teams/" + team1Slug + "/reports?status=RESOLVED", null)
        .statusCode(200)
        .body("items", hasSize(1));
  }

  @Test
  void anApplication_neitherSeesNorDecidesNorFilesAReportOfARequest() {
    ask(USER4).statusCode(200);
    String id = pendingId();
    String token = application(user1);
    ReportRequest quoting =
        new ReportRequest(
            team1Slug,
            ReportTargetType.MEMBER,
            TsidUtils.toString(user4.getId()),
            ReportReason.HARASSMENT,
            null,
            null,
            id);

    with(token, "POST", "/api/reports", quoting).statusCode(404);
    queue(USER1).body("items", hasSize(0));
    report(USER1, user4, id).statusCode(204);

    String teamReports = "/api/teams/" + team1Slug + "/reports";
    with(token, "GET", teamReports, null).statusCode(200).body("items", hasSize(0));
    with(token, "GET", "/api/teams/" + team1Slug + "/dashboard", null)
        .statusCode(200)
        .body("organizer.reports.openCount", equalTo(0));
    with(
            token,
            "POST",
            teamReports + "/resolve",
            Map.of(
                "targetType",
                "MEMBER",
                "targetId",
                TsidUtils.toString(user4.getId()),
                "action",
                "DISMISS"))
        .statusCode(404);
    queue(USER1).body("items", hasSize(1));
    assertEquals(1, dashboardReports(USER1));
  }

  @Test
  void aDecisionOfAnOrganizer_expiresTheirNotification_whenOnlyAnAdminOnlyReportIsLeft() {
    dataService.addUserToTeam(user5, team1, TeamRole.ADMIN);
    ask(USER4).statusCode(200);
    String id = pendingId();
    report(USER1, user4, id).statusCode(204);
    drain();
    accept(USER1, id).statusCode(200);
    report(USER3, user4, null).statusCode(204);
    drain();
    assertTrue(
        notifications.notificationTypesFor(user2).contains(NotificationType.CONTENT_REPORTED));
    long organizerBefore = unread(USER2);
    long adminBefore = unread(USER5);
    assertTrue(organizerBefore > 0);

    // Only the ordinary report: the administrators' one stays open.
    dismiss(USER2, user4).statusCode(204);

    queue(USER1).body("items", hasSize(1));
    assertEquals(organizerBefore - 1, unread(USER2));
    assertEquals(adminBefore, unread(USER5));
  }

  @Test
  void anOrdinaryReportOfTheSamePerson_staysVisibleToOrganizers() {
    ask(USER4).statusCode(200);
    report(USER1, user4, pendingId()).statusCode(204);
    accept(USER1, pendingId()).statusCode(200);

    report(USER3, user4, null).statusCode(204);

    queue(USER2).body("items", hasSize(1)).body("items[0].reportCount", equalTo(1));
    queue(USER2).body("items[0].excerpt", equalTo("Test User 4"));
    queue(USER1).body("items[0].reportCount", equalTo(2));
  }

  @Test
  void aReportWithBothQuotes_orOfAnotherType_isABadRequest() {
    ask(USER4).statusCode(200);
    String id = pendingId();

    call(
            USER1,
            "POST",
            "/api/reports",
            new ReportRequest(
                team1Slug,
                ReportTargetType.MEMBER,
                TsidUtils.toString(user4.getId()),
                ReportReason.SPAM,
                null,
                id,
                id))
        .statusCode(400);
    call(
            USER1,
            "POST",
            "/api/reports",
            new ReportRequest(
                team1Slug,
                ReportTargetType.POST,
                TsidUtils.toString(user4.getId()),
                ReportReason.SPAM,
                null,
                null,
                id))
        .statusCode(400);
  }

  private int dashboardReports(String userName) {
    return call(userName, "GET", "/api/teams/" + team1Slug + "/dashboard", null)
        .statusCode(200)
        .extract()
        .path("organizer.reports.openCount");
  }

  @Inject fr.pedalons.service.notification.NotificationDispatchService dispatchService;

  private void drain() {
    while (dispatchService.dispatchOne()) {
      // fan out everything queued
    }
  }

  // ---------------------------------------------------------------- erasure

  @Test
  void erasingTheAccount_removesRequests_notificationsAndReports() {
    ask(USER4).statusCode(200);
    report(USER1, user4, pendingId()).statusCode(204);

    erasureService.eraseById(user4.getId());

    assertTrue(dataService.joinRequests(team1).isEmpty());
    list(USER1).statusCode(200).body("total", equalTo(0));
    inbox(USER1).body("items.findAll { it.type == 'TEAM_INVITATION' }", hasSize(0));
    queue(USER1).body("items", hasSize(0));
    assertFalse(
        new ArrayList<>(notifications.eventEntries())
            .stream().anyMatch(e -> "Test User 4".equals(e.getActorName())));
  }
}

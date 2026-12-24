package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.notNullValue;
import static org.hamcrest.Matchers.nullValue;
import static org.hamcrest.Matchers.startsWith;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.team.Team;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.TeamTier;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.team.InviteLinkGuard;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The team's invitation link (docs/LEDGER_*.md API-340): who manages it, what it shows, who gets in.
 *
 * <p>Fixture: on {@code team2}, a private team that is not joinable, user1 is ADMIN, user2
 * ORGANIZER, user3 MEMBER; user4 and user5 are not members.
 */
@QuarkusTest
class TeamInviteLinkResourceTest extends AbstractResourceTest {

  private static final String PREVIEW = "/api/invitations/link/preview";
  private static final String JOIN = "/api/invitations/link/join";

  @Inject InviteLinkGuard guard;

  @BeforeEach
  void setUpTest() {
    setUp();
    guard.clear();
  }

  private String linkPath() {
    return "/api/teams/" + team2Slug + "/invite-link";
  }

  private ValidatableResponse call(String userName, String method, String path, Object body) {
    var spec = given().contentType(ContentType.JSON);
    if (userName != null) {
      spec = spec.auth().oauth2(getAccessToken(userName));
    }
    if (body != null) {
      spec = spec.body(body);
    }
    return spec.when().request(method, path).then();
  }

  private String create() {
    String url =
        call(USER1, "POST", linkPath(), Map.of("validityDays", 30))
            .statusCode(201)
            .extract()
            .path("url");
    return url.substring(url.indexOf("token=") + "token=".length());
  }

  private ValidatableResponse preview(String userName, String token) {
    return call(userName, "POST", PREVIEW, Map.of("token", token));
  }

  private ValidatableResponse join(String userName, String token) {
    return call(userName, "POST", JOIN, Map.of("token", token));
  }

  private static Instant inAnHour() {
    return Instant.now().plusSeconds(3600);
  }

  // ---------------------------------------------------------------- managing

  @Test
  void create_thenReadAgain_givesTheSameLink() {
    call(USER1, "GET", linkPath(), null)
        .statusCode(200)
        .body("active", equalTo(false))
        .body("url", nullValue())
        .body("expiresAt", nullValue());

    Instant before = Instant.now();
    var created =
        call(USER1, "POST", linkPath(), Map.of("validityDays", 7))
            .statusCode(201)
            .body("active", equalTo(true))
            .body("url", startsWith(domain.getBaseUrl()))
            .body("url", containsString("/join?token="))
            .extract();
    Instant expiresAt = Instant.parse(created.path("expiresAt"));
    assertFalse(expiresAt.isBefore(before.plusSeconds(7 * 86_400 - 5)));
    assertFalse(expiresAt.isAfter(Instant.now().plusSeconds(7 * 86_400 + 5)));

    call(USER1, "GET", linkPath(), null)
        .statusCode(200)
        .body("url", equalTo(created.<String>path("url")));
  }

  @Test
  void createAgain_replacesTheLink() {
    String first = create();
    String second = create();

    preview(null, first).statusCode(400).body("code", equalTo("TEAM_INVITE_INVALID"));
    preview(null, second).statusCode(200);
    assertEquals(1, dataService.countInviteLinks(team2));
  }

  @Test
  void revoke_killsTheLink_andIsIdempotent() {
    String token = create();

    call(USER1, "DELETE", linkPath(), null).statusCode(204);
    preview(null, token).statusCode(400).body("code", equalTo("TEAM_INVITE_INVALID"));
    call(USER1, "DELETE", linkPath(), null).statusCode(204);
  }

  @Test
  void managing_isForAdministratorsOnly() {
    Object body = Map.of("validityDays", 30);
    for (String userName : List.of(USER2, USER3, USER4)) {
      call(userName, "GET", linkPath(), null).statusCode(403);
      call(userName, "POST", linkPath(), body).statusCode(403);
      call(userName, "DELETE", linkPath(), null).statusCode(403);
    }
    call(null, "GET", linkPath(), null).statusCode(401);
    call(null, "POST", linkPath(), body).statusCode(401);
    call(null, "DELETE", linkPath(), null).statusCode(401);

    dataService.createPlatformAdminUser("platform@example.com", "Platform");
    call("platform", "POST", linkPath(), body).statusCode(201);
  }

  @Test
  void managing_isClosedToApplicationsAndPairedDevices() {
    for (String token :
        List.of(
            testTokens.forApplication(user1, "pdl_test", EnumSet.allOf(OAuthScope.class)),
            testTokens.device(user1, "karoo"))) {
      for (String method : List.of("GET", "POST", "DELETE")) {
        var spec = given().contentType(ContentType.JSON).auth().oauth2(token);
        if (method.equals("POST")) {
          spec = spec.body(Map.of("validityDays", 30));
        }
        spec.when().request(method, linkPath()).then().statusCode(403);
      }
    }
    assertEquals(0, dataService.countInviteLinks(team2));
  }

  @Test
  void create_outOfBounds_returns400() {
    call(USER1, "POST", linkPath(), Map.of("validityDays", 0)).statusCode(400);
    call(USER1, "POST", linkPath(), Map.of("validityDays", 91)).statusCode(400);
    Map<String, Object> missing = new HashMap<>();
    missing.put("validityDays", null);
    call(USER1, "POST", linkPath(), missing).statusCode(400);
  }

  // ---------------------------------------------------------------- reading

  @Test
  void preview_showsTheNameOnly_andTheSlugToAMember() {
    String token = create();

    var anonymous = preview(null, token).statusCode(200).extract();
    assertEquals(Map.of("teamName", "Team 2"), anonymous.jsonPath().getMap("$"));
    preview(USER4, token).statusCode(200).body("teamSlug", nullValue());
    preview(USER3, token).statusCode(200).body("teamSlug", equalTo(team2Slug));
    // Reading joins nobody.
    preview(USER4, token).statusCode(200).body("teamSlug", nullValue());
  }

  @Test
  void everyUnusableLink_getsTheSameAnswer() {
    Domain other =
        dataService.createDomain("other.example.org", "Other", "https://other.example.org");
    User stranger = dataService.createUser(other, "stranger@example.com", "Stranger");
    Team elsewhere =
        dataService.createTeam(other, stranger, "Elsewhere", "elsewhere", Visibility.PUBLIC);
    Team trashed = dataService.createTeam(user1, "Trashed", "trashed", Visibility.PUBLIC);
    String deleted = dataService.createInviteLink(trashed, user1, inAnHour());
    dataService.softDeleteTeam(trashed);
    List<String> unusable =
        List.of(
            "A".repeat(43),
            dataService.createInviteLink(team2, user1, Instant.now().minusSeconds(60)),
            dataService.createInviteLink(elsewhere, stranger, inAnHour()),
            deleted);

    Map<String, Object> reference = null;
    for (String token : unusable) {
      for (ValidatableResponse response : List.of(preview(null, token), join(USER4, token))) {
        Map<String, Object> body = response.statusCode(400).extract().jsonPath().getMap("$");
        body.remove("timestamp");
        body.remove("traceId");
        if (reference == null) {
          reference = body;
        }
        assertEquals(reference, body);
      }
    }
    assertEquals("TEAM_INVITE_INVALID", reference.get("code"));
  }

  // ---------------------------------------------------------------- joining

  @Test
  void join_makesAMember_onceOnly() {
    String token = create();

    join(USER4, token).statusCode(200).body("role", equalTo("MEMBER"));
    join(USER4, token).statusCode(200).body("role", equalTo("MEMBER"));
    // An administrator stays one.
    join(USER1, token).statusCode(200).body("role", equalTo("ADMIN"));
    call(USER4, "GET", "/api/teams/" + team2Slug, null).statusCode(200);
  }

  @Test
  void join_needsASession_andTheParticipateScope() {
    String token = create();

    join(null, token).statusCode(401);
    applicationJoin(user4, token, EnumSet.of(OAuthScope.READ))
        .statusCode(403)
        .body("code", equalTo("INSUFFICIENT_SCOPE"));
    applicationJoin(user4, token, EnumSet.of(OAuthScope.PARTICIPATE))
        .statusCode(200)
        .body("id", notNullValue());
  }

  private ValidatableResponse applicationJoin(User user, String token, Set<OAuthScope> scopes) {
    return given()
        .contentType(ContentType.JSON)
        .auth()
        .oauth2(testTokens.forApplication(user, "pdl_test", scopes))
        .body(Map.of("token", token))
        .when()
        .post(JOIN)
        .then();
  }

  @Test
  void join_aFullFreeTeam_isRefused_whoeverMadeTheLink() {
    dataService.addFillerMembers(team2, "filler", 22);
    User platform = dataService.createPlatformAdminUser("platform@example.com", "Platform");
    String token = dataService.createInviteLink(team2, platform, inAnHour());

    join(USER4, token)
        .statusCode(409)
        .body("code", equalTo("TEAM_MEMBER_LIMIT_REACHED"))
        .body("errorDetails.limit", equalTo(25))
        .body("errorDetails.current", equalTo(25));
    preview(USER4, token).statusCode(200).body("teamSlug", nullValue());

    dataService.setTeamTier(team2, TeamTier.UNLOCKED);
    join(USER4, token).statusCode(200);
  }

  /** Decided: a removed member comes back with a live link, and not after a new one. */
  @Test
  void aRemovedMember_mayComeBackUntilTheLinkIsReplaced() {
    String token = create();
    join(USER4, token).statusCode(200);
    dataService.removeMember(user4, team2);

    join(USER4, token).statusCode(200);
    dataService.removeMember(user4, team2);
    create();

    join(USER4, token).statusCode(400);
  }

  @Test
  void unusableLinksAreLimited_usableOnesAreNot() {
    String token = create();
    for (int i = 0; i < 60; i++) {
      preview(null, token).statusCode(200);
    }
    for (int i = 0; i < 20; i++) {
      preview(null, "B".repeat(43)).statusCode(400);
    }

    preview(null, "B".repeat(43))
        .statusCode(429)
        .header("Retry-After", notNullValue())
        .body("code", equalTo("TEAM_INVITE_LINK_RATE_LIMITED"));
    // A club behind one address that wore out a dead link still gets in by the good one.
    preview(null, token).statusCode(200);
    join(USER4, token).statusCode(200);
  }
}

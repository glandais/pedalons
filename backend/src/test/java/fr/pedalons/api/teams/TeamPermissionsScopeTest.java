package fr.pedalons.api.teams;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The team's {@code permissions} block crosses the caller's role with the scopes of the token
 * (docs/LEDGER_*.md API-279): a flag is true only when the role allows the creation <b>and</b> the
 * endpoint behind it would accept the token. team1: user1 admin, user2 organizer, user3 member.
 */
@QuarkusTest
class TeamPermissionsScopeTest extends AbstractResourceTest {

  private static final String CLIENT = "team-permissions-app";

  private static final Set<OAuthScope> READ = Set.of(OAuthScope.READ);
  private static final Set<OAuthScope> PARTICIPATE =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE);
  private static final Set<OAuthScope> CONTENT =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT);
  private static final Set<OAuthScope> TEAM_ADMIN =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT, OAuthScope.TEAM_ADMIN);

  /** Valid: an invalid body is a 400 before the role is even looked at, and would hide the 403. */
  private static final String DRAFT_RIDE =
      """
      {
        "name": "Sunday Ride",
        "media": {},
        "dateTime": "2030-06-02T08:00:00",
        "status": "DRAFT",
        "visibility": "TEAM",
        "groups": [{"name": "G1"}]
      }
      """;

  @BeforeEach
  @Override
  protected void setUp() {
    super.setUp();
  }

  private String app(User user, Set<OAuthScope> scopes) {
    return testTokens.forApplication(user, CLIENT, scopes);
  }

  private ValidatableResponse detail(String token) {
    return given()
        .auth()
        .oauth2(token)
        .when()
        .get("/api/teams/" + team1Slug)
        .then()
        .statusCode(200);
  }

  private static ValidatableResponse expect(
      ValidatableResponse response,
      String prefix,
      boolean ride,
      boolean trip,
      boolean route,
      boolean post,
      boolean ad,
      boolean editTeam) {
    return response
        .body(prefix + "canCreateRide", equalTo(ride))
        .body(prefix + "canCreateTrip", equalTo(trip))
        .body(prefix + "canCreateRoute", equalTo(route))
        .body(prefix + "canCreatePost", equalTo(post))
        .body(prefix + "canCreateAd", equalTo(ad))
        .body(prefix + "canEditTeam", equalTo(editTeam));
  }

  private int createRide(String token) {
    return given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body(DRAFT_RIDE)
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .extract()
        .statusCode();
  }

  private int updateTeam(String token) {
    return given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body("{}")
        .when()
        .put("/api/teams/" + team1Slug)
        .then()
        .extract()
        .statusCode();
  }

  // ==================== Full token ====================

  @Test
  void aSiteTokenGivesEachRoleItsRights() {
    expect(detail(testTokens.site(user1)), "permissions.", true, true, true, true, true, true);
    expect(detail(testTokens.site(user2)), "permissions.", true, true, true, true, true, false);
    expect(detail(testTokens.site(user3)), "permissions.", false, false, false, false, true, false);
    // The role stays the real one: the block is what changes with the token.
    detail(testTokens.site(user2)).body("role", equalTo("ORGANIZER"));
  }

  @Test
  void anAnonymousCallerGetsABlockOfFalse() {
    expect(
        given().when().get("/api/teams/" + team1Slug).then().statusCode(200),
        "permissions.",
        false,
        false,
        false,
        false,
        false,
        false);
  }

  // ==================== Reduced tokens ====================

  @Test
  void anOrganizersReadTokenCreatesNothingAndIsRefused() {
    String token = app(user2, READ);
    expect(detail(token), "permissions.", false, false, false, false, false, false)
        .body("role", equalTo("ORGANIZER"));
    // The block does not lie: the creation it says false to answers 403.
    assertEquals(403, createRide(token));
  }

  @Test
  void anOrganizersParticipateTokenOnlyCreatesAds() {
    String token = app(user2, PARTICIPATE);
    expect(detail(token), "permissions.", false, false, false, false, true, false);
    assertEquals(403, createRide(token));
  }

  @Test
  void anAdminsContentTokenCreatesButCannotEditTheTeam() {
    String token = app(user1, CONTENT);
    expect(detail(token), "permissions.", true, true, true, true, true, false);
    assertEquals(201, createRide(token));
    assertEquals(403, updateTeam(token));
  }

  @Test
  void anAdminsTeamAdminTokenDoesEverything() {
    String token = app(user1, TEAM_ADMIN);
    expect(detail(token), "permissions.", true, true, true, true, true, true);
    assertNotEquals(403, updateTeam(token));
  }

  @Test
  void aMembersFlagsStayTheRolesWhateverTheScopes() {
    // The scope never grants a right: a member is no organizer even with every scope.
    String token = app(user3, OAuthScope.ALL);
    expect(detail(token), "permissions.", false, false, false, false, true, false);
    assertEquals(403, createRide(token));
  }

  // ==================== Listings ====================

  @Test
  void theListingCarriesTheSameBlockAsTheDetail() {
    String token = app(user2, READ);
    expect(
        given()
            .auth()
            .oauth2(token)
            .queryParam("minRole", "MEMBER")
            .when()
            .get("/api/teams")
            .then()
            .statusCode(200)
            .body("teams.find { it.slug == '" + team1Slug + "' }.role", equalTo("ORGANIZER")),
        "teams.find { it.slug == '" + team1Slug + "' }.permissions.",
        false,
        false,
        false,
        false,
        false,
        false);

    String content = app(user2, CONTENT);
    expect(
        given()
            .auth()
            .oauth2(content)
            .queryParam("minRole", "MEMBER")
            .when()
            .get("/api/teams")
            .then()
            .statusCode(200),
        "teams.find { it.slug == '" + team1Slug + "' }.permissions.",
        true,
        true,
        true,
        true,
        true,
        false);
  }
}

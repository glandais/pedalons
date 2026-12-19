package fr.pedalons.api.common;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.ad.Ad;
import fr.pedalons.domain.post.Post;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.AdType;
import fr.pedalons.enums.OAuthScope;
import io.quarkus.test.junit.QuarkusTest;
import java.time.Instant;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The {@code permissions} block follows the scopes of an application's token (docs/LEDGER_*.md
 * API-270): a flag is true only when the role allows the action <b>and</b> the endpoint behind it
 * would accept the token, so a client never offers a control that answers 403. team1: user1 admin,
 * user2 organizer, user3 member.
 */
@QuarkusTest
class ContentPermissionsScopeTest extends AbstractResourceTest {

  private static final String CLIENT = "permissions-app";

  private static final Set<OAuthScope> READ = Set.of(OAuthScope.READ);
  private static final Set<OAuthScope> PARTICIPATE =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE);
  private static final Set<OAuthScope> CONTENT =
      Set.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT);
  private static final Set<OAuthScope> TEAM_ADMIN = OAuthScope.ALL;

  @BeforeEach
  @Override
  protected void setUp() {
    super.setUp();
  }

  private String token(User user, Set<OAuthScope> scopes) {
    return testTokens.forApplication(user, CLIENT, scopes);
  }

  private io.restassured.response.ValidatableResponse get(
      User user, Set<OAuthScope> scopes, String path) {
    return given().auth().oauth2(token(user, scopes)).when().get(path).then().statusCode(200);
  }

  private int delete(User user, Set<OAuthScope> scopes, String path) {
    return given()
        .auth()
        .oauth2(token(user, scopes))
        .when()
        .delete(path)
        .then()
        .extract()
        .statusCode();
  }

  // ==================== Ride ====================

  @Test
  void aRideFollowsTheScopesOfAnOrganizersToken() {
    Ride ride =
        dataService.createRide(
            team1, user2, "Perm ride", "perm-ride", Instant.now().plusSeconds(86400));
    // A ride without a group cannot be registered to: canRegister needs a group still to leave.
    dataService.createRideGroup(user2, ride, "Group");
    String path = "/api/teams/" + team1Slug + "/rides/" + ride.getSlug();

    get(user2, READ, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canDelete", equalTo(false))
        .body("permissions.canRegister", equalTo(false))
        .body("permissions.canComment", equalTo(false))
        // Reading who takes part is a read: the members' view needs no more.
        .body("permissions.canSeeParticipants", equalTo(true));

    get(user2, PARTICIPATE, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canRegister", equalTo(true))
        .body("permissions.canComment", equalTo(true))
        .body("permissions.canSeeParticipants", equalTo(true));

    get(user2, CONTENT, path)
        .body("permissions.canEdit", equalTo(true))
        .body("permissions.canDelete", equalTo(true));

    // Every false flag is a 403 on the matching endpoint, every true one is not.
    assertEquals(403, delete(user2, READ, path));
    assertEquals(403, delete(user2, PARTICIPATE, path));
  }

  @Test
  void aMembersRideFlagsStayFalseWhateverTheScopes() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Member ride", "member-ride", Instant.now().plusSeconds(86400));
    dataService.createRideGroup(user1, ride, "Group");
    String path = "/api/teams/" + team1Slug + "/rides/" + ride.getSlug();

    // The scope never grants a right: a member is no organizer even with every scope.
    get(user3, TEAM_ADMIN, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canDelete", equalTo(false))
        .body("permissions.canRegister", equalTo(true))
        .body("permissions.canComment", equalTo(true));
  }

  @Test
  void canReportFollowsTheParticipateScopeOfPostReports() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Report ride", "report-ride", Instant.now().plusSeconds(86400));
    String path = "/api/teams/" + team1Slug + "/rides/" + ride.getSlug();

    // POST /api/reports needs participate (docs/LEDGER_*.md API-256): a read-only token sees false.
    get(user3, READ, path).body("permissions.canReport", equalTo(false));
    get(user3, PARTICIPATE, path).body("permissions.canReport", equalTo(true));
    // The author never, whatever the scopes (REPORT_SELF).
    get(user1, TEAM_ADMIN, path).body("permissions.canReport", equalTo(false));
  }

  // ==================== Route and post ====================

  @Test
  void aRouteFollowsTheContentScope() {
    Route route = dataService.createRoute(team1, user2, "Perm route");
    String path = "/api/teams/" + team1Slug + "/routes/" + route.getSlug();

    get(user2, PARTICIPATE, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canDelete", equalTo(false))
        .body("permissions.canComment", equalTo(true));
    get(user2, CONTENT, path)
        .body("permissions.canEdit", equalTo(true))
        .body("permissions.canDelete", equalTo(true));

    assertEquals(403, delete(user2, PARTICIPATE, path));
  }

  @Test
  void aPostFollowsTheContentScope() {
    Post post = dataService.createPost(team1, user2, "Perm post", Instant.now());
    String path = "/api/teams/" + team1Slug + "/posts/" + post.getSlug();

    get(user2, READ, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canComment", equalTo(false));
    get(user2, PARTICIPATE, path)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canComment", equalTo(true));
    get(user2, CONTENT, path)
        .body("permissions.canEdit", equalTo(true))
        .body("permissions.canDelete", equalTo(true));

    assertEquals(403, delete(user2, PARTICIPATE, path));
  }

  // ==================== Ad ====================

  @Test
  void anAdminsOwnAdIsEditableWithParticipateAndSomeoneElsesNeedsTeamAdmin() {
    Ad own = dataService.createAd(team1, user1, "Perm own ad", AdType.SALE);
    Ad other = dataService.createAd(team1, user3, "Perm other ad", AdType.SALE);
    String ownPath = "/api/teams/" + team1Slug + "/classifieds/" + own.getSlug();
    String otherPath = "/api/teams/" + team1Slug + "/classifieds/" + other.getSlug();

    get(user1, PARTICIPATE, ownPath).body("permissions.canEdit", equalTo(true));
    // The author's branch needs PARTICIPATE too: a read-only token sees false, and a 403 behind.
    get(user1, READ, ownPath)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canDelete", equalTo(false));
    assertEquals(403, delete(user1, READ, ownPath));
    get(user1, PARTICIPATE, otherPath)
        .body("permissions.canEdit", equalTo(false))
        .body("permissions.canDelete", equalTo(false));
    get(user1, TEAM_ADMIN, otherPath)
        .body("permissions.canEdit", equalTo(true))
        .body("permissions.canDelete", equalTo(true));

    assertEquals(403, delete(user1, PARTICIPATE, otherPath));
  }
}

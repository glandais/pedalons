package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.ride.Ride;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.enums.Visibility;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.Response;
import java.time.Duration;
import java.time.Instant;
import java.util.EnumSet;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * What an application's scopes let it call (docs/LEDGER_*.md API-270): the filter reads the
 * session an application opened through OAuth, refuses with {@code 403 INSUFFICIENT_SCOPE} and the
 * RFC 6750 challenge, and leaves every other caller alone. One witness operation per scope; the
 * whole table is pinned by {@link DelegatedScopeInventoryTest}. team1 has user1 as admin, user2 as
 * organizer and user3 as member.
 */
@QuarkusTest
class DelegatedScopeFilterTest extends AbstractCentralSignInTest {

  private static final String CLIENT = "scope-app";
  private static final String INSUFFICIENT = "INSUFFICIENT_SCOPE";

  private record Opened(String access, String refresh) {}

  /** A live session an application holds, with exactly {@code scopes} ({@code null}: previous release). */
  private Opened application(User user, @Nullable Set<OAuthScope> scopes) {
    String refreshToken = "refresh-" + UUID.randomUUID();
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AuthSession opened =
                  new AuthSession(
                      sessionRepository.getEntityManager().getReference(User.class, user.getId()),
                      TokenUtils.hashToken(refreshToken),
                      Instant.now().plus(Duration.ofDays(30)));
              opened.setDeviceClient(AuthSession.OAUTH_CLIENT_PREFIX + CLIENT);
              opened.setScope(scopes == null ? null : OAuthScope.format(scopes));
              sessionRepository.persistAndFlush(opened);
              return opened;
            });
    return new Opened(testTokens.forSession(user, session), refreshToken);
  }

  private String token(User user, OAuthScope... scopes) {
    return testTokens.forApplication(
        user, CLIENT, scopes.length == 0 ? EnumSet.noneOf(OAuthScope.class) : Set.of(scopes));
  }

  private Response call(String token, String method, String path) {
    var spec = given().contentType(ContentType.JSON).body("{}");
    if (token != null) {
      spec = spec.auth().oauth2(token);
    }
    return spec.when().request(method, path);
  }

  private static void assertInsufficient(Response r, String challengeScope) {
    r.then().statusCode(403).body("code", equalTo(INSUFFICIENT));
    assertEquals(
        "Bearer error=\"insufficient_scope\", scope=\"" + challengeScope + "\"",
        r.header("WWW-Authenticate"));
    assertEquals("no-store", r.header("Cache-Control"));
  }

  /** Whatever else the operation answered (400 for a body of {@code {}}, 404...), not this. */
  private static void assertNotInsufficient(Response r) {
    String code =
        r.contentType() != null && r.contentType().contains("json")
            ? r.jsonPath().getString("code")
            : null;
    assertFalse(r.statusCode() == 403 && INSUFFICIENT.equals(code), "answered " + r.asString());
  }

  private String rideDetail(Ride ride) {
    return "/api/teams/" + team1Slug + "/rides/" + ride.getSlug();
  }

  // --- One witness per scope ---

  private static final String WITNESSES =
      """
      GET, /api/teams/{team}/rides/any, read
      POST, /api/teams/{team}/rides/any/groups/0abc/join, participate
      POST, /api/teams/{team}/rides, content
      PUT, /api/teams/{team}, team_admin
      GET, /api/users/me, profile email
      """;

  @ParameterizedTest
  @CsvSource(textBlock = WITNESSES)
  void aTokenWithoutTheScopeIsRefused_withTheChallenge(String method, String path, String needed) {
    path = path.replace("{team}", team1Slug);

    assertInsufficient(call(token(user1, OAuthScope.OPENID), method, path), needed);
  }

  @ParameterizedTest
  @CsvSource(textBlock = WITNESSES)
  void aTokenWithTheScopeIsLetThrough(String method, String path, String needed) {
    path = path.replace("{team}", team1Slug);
    OAuthScope[] scopes =
        java.util.Arrays.stream(needed.split(" "))
            .map(v -> OAuthScope.ofProtocol(v).orElseThrow())
            .toArray(OAuthScope[]::new);

    assertNotInsufficient(call(token(user1, scopes), method, path));
  }

  @Test
  void theIdentityScopesAreAskedForTogether() {
    // profile alone does not hand over the address the user's DTO carries
    assertInsufficient(
        call(token(user1, OAuthScope.PROFILE), "GET", "/api/users/me"), "profile email");
    assertInsufficient(
        call(token(user1, OAuthScope.EMAIL), "GET", "/api/users/me"), "profile email");
    call(token(user1, OAuthScope.PROFILE, OAuthScope.EMAIL), "GET", "/api/users/me")
        .then()
        .statusCode(200);
  }

  // --- Reads that need no sign-in still ask an application for a scope ---

  @Test
  void aPermitAllRead_isRefusedToAnOpenIdTokenAndOpenToNoToken() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Public ride", "scope-public", Instant.now().plusSeconds(86400));

    assertInsufficient(call(token(user2, OAuthScope.OPENID), "GET", rideDetail(ride)), "read");
    given().when().get(rideDetail(ride)).then().statusCode(200);
    given()
        .auth()
        .oauth2(token(user2, OAuthScope.READ))
        .when()
        .get(rideDetail(ride))
        .then()
        .statusCode(200);
  }

  @Test
  void aFileUnderThePublicSegmentIsReadWithTheScopeToo() {
    // The segment is a cache hint: the caller is checked against the file each time (API-270)
    String path = "/api/download/public/assets/" + team1Slug + "/0abc/file.pdf";

    assertInsufficient(call(token(user2, OAuthScope.OPENID), "GET", path), "read");
    assertNotInsufficient(call(token(user2, OAuthScope.READ), "GET", path));
  }

  // --- The ladder ---

  @Test
  void aHigherScopeCoversTheLowerOnes() {
    Ride ride =
        dataService.createRide(
            team1, user1, "Ladder ride", "scope-ladder", Instant.now().plusSeconds(86400));
    String all =
        token(
            user1,
            OAuthScope.READ,
            OAuthScope.PARTICIPATE,
            OAuthScope.CONTENT,
            OAuthScope.TEAM_ADMIN);

    call(all, "GET", rideDetail(ride)).then().statusCode(200);
    assertNotInsufficient(call(all, "POST", "/api/teams/" + team1Slug + "/rides"));
    assertNotInsufficient(call(all, "PUT", "/api/teams/" + team1Slug));
  }

  @Test
  void aSessionOfThePreviousRelease_withNoScope_holdsEveryScope() {
    Opened previous = application(user1, null);
    Ride ride =
        dataService.createRide(
            team1, user1, "Previous ride", "scope-previous", Instant.now().plusSeconds(86400));

    call(previous.access(), "GET", rideDetail(ride)).then().statusCode(200);
    assertNotInsufficient(call(previous.access(), "POST", "/api/teams/" + team1Slug + "/rides"));
    assertNotInsufficient(call(previous.access(), "PUT", "/api/teams/" + team1Slug));
  }

  // --- Who is never asked ---

  @Test
  void theSiteIsNeverAskedForAScope() {
    String token = testTokens.site(user1);

    assertNotInsufficient(call(token, "POST", "/api/teams/" + team1Slug + "/rides"));
    assertNotInsufficient(call(token, "PUT", "/api/teams/" + team1Slug));
    call(token, "GET", "/api/users/me").then().statusCode(200);
  }

  // --- A Karoo, a Garmin: the device operations only (docs/LEDGER_*.md SEC-62) ---

  /**
   * The device flow takes any client name: a session it opens holds no scope, so it is kept to
   * {@code /api/device/**} and to what asks for none. A 403, never the 401 a device takes for
   * « pair again ».
   */
  @ParameterizedTest
  @ValueSource(strings = {"karoo", "garmin", "an-application-saying-it-is-a-device"})
  void aDeviceSessionIsKeptToTheDeviceOperations(String client) {
    String token = testTokens.device(user1, client);
    Ride ride =
        dataService.createRide(team1, user1, "Device", "device", Instant.now().plusSeconds(86400));

    call(token, "GET", "/api/device/me").then().statusCode(200);
    call(token, "GET", "/api/device/routes").then().statusCode(200);

    for (String[] refused :
        new String[][] {
          {"GET", rideDetail(ride)},
          {"GET", "/api/users/me"},
          {"GET", "/api/teams"},
          {"POST", "/api/teams/" + team1Slug + "/rides"},
          {"PUT", "/api/teams/" + team1Slug},
          {"GET", "/api/oauth/userinfo"},
        }) {
      Response r = call(token, refused[0], refused[1]);
      r.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
      assertEquals("no-store", r.header("Cache-Control"));
    }
  }

  @Test
  void aDeviceCanAlwaysEndItsOwnAccess() {
    String token = testTokens.device(user1, "karoo");

    call(token, "POST", "/api/auth/logout").then().statusCode(204);
  }

  @Test
  void anAliasSessionIsNeverAskedForAScope() {
    String token = testTokens.forAlias(user1, alias.getId());

    given()
        .auth()
        .oauth2(token)
        .header("X-Forwarded-Host", ALIAS_HOST)
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200);
    given()
        .auth()
        .oauth2(token)
        .header("X-Forwarded-Host", ALIAS_HOST)
        .contentType(ContentType.JSON)
        .body("{}")
        .when()
        .post("/api/teams/" + team1Slug + "/rides")
        .then()
        .statusCode(org.hamcrest.Matchers.not(403));
  }

  // --- What comes before and after the filter ---

  @Test
  void aRevokedSessionIsUnauthorized_beforeAnyScopeIsRead() {
    String token = token(user1, OAuthScope.OPENID);
    QuarkusTransaction.requiringNew().run(() -> sessionRepository.revokeAllByUserId(user1.getId()));

    call(token, "GET", "/api/teams/" + team1Slug + "/rides/any").then().statusCode(401);
  }

  @Test
  void aMemberSessionOperationAnswersItsOwnForbidden_notALackOfScope() {
    Response r = call(token(user1, OAuthScope.OPENID), "GET", "/api/calendar/token");

    r.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
  }

  @Test
  void theProfileSummaryHidesTheOtherAccessesAndThePasskeysFromAnApplication() {
    Response r = call(token(user1, OAuthScope.READ), "GET", "/api/users/me/profile-summary");

    r.then()
        .statusCode(200)
        .body("passkeyCount", equalTo(0))
        .body("pairedDevices.size()", equalTo(0));
  }

  @Test
  void anOperationWithoutScopeIsOpenToAnyApplication() {
    call(token(user1, OAuthScope.OPENID), "GET", "/api/config").then().statusCode(200);
  }

  @Test
  void anApplicationCanAlwaysEndItsOwnAccess() {
    Opened opened = application(user1, Set.of(OAuthScope.OPENID));

    given()
        .auth()
        .oauth2(opened.access())
        .header("X-Refresh-Token", opened.refresh())
        .contentType(ContentType.JSON)
        .when()
        .post("/api/auth/logout")
        .then()
        .statusCode(204);

    // The access is closed: the session is revoked
    given().auth().oauth2(opened.access()).when().get("/api/oauth/userinfo").then().statusCode(401);
  }

  @Test
  void aTileTokenIsMintedWithReadOnly() {
    assertInsufficient(call(token(user1, OAuthScope.OPENID), "POST", "/api/tiles/token"), "read");
    call(token(user1, OAuthScope.READ), "POST", "/api/tiles/token").then().statusCode(200);
  }

  // --- The refresh token in a cookie is no second way in ---

  @Test
  void anApplicationsRefreshTokenInACookieReadsNothingOfTheTeam() {
    Route route = dataService.createRoute(team1, user1, "Team Route", Visibility.TEAM);
    String path = "/api/teams/" + team1Slug + "/routes/" + route.getSlug();
    Opened app = application(user1, Set.of(OAuthScope.OPENID));
    Opened site = siteSession(user1);

    // No Origin header: the cross-site filter lets the request through
    int asApplication =
        given().cookie("refresh_token", app.refresh()).when().get(path).statusCode();
    assertTrue(asApplication == 404 || asApplication == 403, "answered " + asApplication);
    given().cookie("refresh_token", site.refresh()).when().get(path).then().statusCode(200);
  }

  private Opened siteSession(User user) {
    String refreshToken = "refresh-" + UUID.randomUUID();
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AuthSession opened =
                  new AuthSession(
                      sessionRepository.getEntityManager().getReference(User.class, user.getId()),
                      TokenUtils.hashToken(refreshToken),
                      Instant.now().plus(Duration.ofDays(30)));
              sessionRepository.persistAndFlush(opened);
              return opened;
            });
    return new Opened(testTokens.forSession(user, session), refreshToken);
  }

  // --- @Admin is read on the method ---

  @Test
  void adminOnTheMethodRefusesANonAdmin_andAnAdminsApplication() {
    User admin = dataService.createPlatformAdminUser("scope-admin@example.com", "Scope Admin");
    String path = "/api/admin/thumbnails/catch-up";

    call(testTokens.site(user1), "GET", path).then().statusCode(403);
    call(testTokens.site(admin), "GET", path).then().statusCode(200);
    // An application holds no platform right, whatever the scope
    call(token(admin, OAuthScope.READ, OAuthScope.TEAM_ADMIN), "GET", path).then().statusCode(403);
  }
}

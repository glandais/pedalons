package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.Visibility;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.service.security.TileTokenService;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * What an external application's or a paired device's token may not do without the member
 * (docs/LEDGER_*.md API-203): take the account over, open or close another access, or act as the
 * platform admin its owner is.
 */
@QuarkusTest
class DelegatedTokenResourceTest extends AbstractResourceTest {

  private static final String APPLICATION = AuthSession.OAUTH_CLIENT_PREFIX + "Mon appli";

  @Inject AuthSessionRepository authSessionRepository;
  @Inject TileTokenService tileTokenService;

  private User admin;

  private record Tokens(String access, String refresh) {}

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    admin = dataService.createPlatformAdminUser("padmin@example.com", "Platform Admin");
  }

  /** A live session of [user], held by [client] — null for the site's own. */
  private Tokens session(User user, @Nullable String client) {
    String refreshToken = "refresh-" + UUID.randomUUID();
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              AuthSession opened =
                  new AuthSession(
                      authSessionRepository
                          .getEntityManager()
                          .getReference(User.class, user.getId()),
                      TokenUtils.hashToken(refreshToken),
                      Instant.now().plus(Duration.ofDays(30)));
              opened.setDeviceClient(client);
              authSessionRepository.persistAndFlush(opened);
              return opened;
            });
    String accessToken = testTokens.forSession(user, session);
    return new Tokens(accessToken, refreshToken);
  }

  private static ValidatableResponse get(String token, String path) {
    return given().auth().oauth2(token).when().get(path).then();
  }

  // --- The member's own session only ---

  @ParameterizedTest
  @CsvSource({
    "POST, /api/auth/email/change-request",
    "POST, /api/auth/logout-all",
    "POST, /api/auth/central/authorize",
    "GET, /api/auth/passkeys/registration-options",
    "POST, /api/auth/passkeys/register",
    "DELETE, /api/auth/passkeys/0abc",
    "POST, /api/device/oauth/complete",
    "POST, /api/device/oauth/deny",
    "POST, /api/oauth/authorize",
    "GET, /api/oauth/authorize",
    "DELETE, /api/users/me/devices/0abc",
    "GET, /api/users/me/oauth-clients",
    "POST, /api/users/me/oauth-clients",
    "PUT, /api/users/me/oauth-clients/0abc",
    "DELETE, /api/users/me/oauth-clients/0abc",
    "POST, /api/users/me/export",
    "DELETE, /api/users/me",
    "GET, /api/calendar/token",
    "POST, /api/calendar/token/regenerate",
    "GET, /api/gps/connect/GARMIN",
    "POST, /api/gps/complete/GARMIN",
    "DELETE, /api/gps/disconnect/GARMIN",
    "GET, /api/teams/any-team/webhook",
    "PUT, /api/teams/any-team/webhook",
    "DELETE, /api/teams/any-team/webhook",
    "POST, /api/teams/any-team/webhook/test",
    "GET, /api/teams/any-team/webhook/comments",
    "PUT, /api/teams/any-team/webhook/comments",
    "DELETE, /api/teams/any-team/webhook/comments",
    "POST, /api/teams/any-team/webhook/comments/test",
    "PUT, /api/teams/any-team/members/0abc",
    "DELETE, /api/teams/any-team/members/0abc",
    "DELETE, /api/teams/any-team",
    "PATCH, /api/teams/any-team/slug",
    "POST, /api/teams/any-team/invitations",
    "DELETE, /api/teams/any-team/invitations/0abc",
    "POST, /api/push-devices",
    "POST, /api/push-devices/unregister",
    // The lot of the scopes (docs/LEDGER_*.md API-270): what no scope opens
    "DELETE, /api/teams/any-team/classifieds/0abc/permanent",
    "DELETE, /api/teams/any-team/pages/0abc/permanent",
    "DELETE, /api/teams/any-team/posts/0abc/permanent",
    "DELETE, /api/teams/any-team/rides/0abc/permanent",
    "DELETE, /api/teams/any-team/routes/0abc/permanent",
    "DELETE, /api/teams/any-team/trips/0abc/permanent",
    "POST, /api/teams/any-team/rides/0abc/messages",
    "GET, /api/auth/passkeys",
    "PUT, /api/gps/connections/GARMIN/auto-sync",
    "POST, /api/biketeam-migration/preview",
    "POST, /api/biketeam-migration/confirm",
    "GET, /api/teams/any-team/invitations",
    "POST, /api/teams/any-team/members",
    "GET, /api/export/download",
    "GET, /api/users/me/devices",
    "GET, /api/users/me/export",
    "GET, /api/users/me/export/0abc",
    "GET, /api/users/me/deletion-impact",
    "GET, /api/users/me/authorized-applications",
    "DELETE, /api/users/me/authorized-applications/0abc",
  })
  void anApplicationAndADeviceAreRefused(String method, String path) {
    for (String client : new String[] {APPLICATION, "karoo"}) {
      given()
          .auth()
          .oauth2(session(user1, client).access())
          .contentType(ContentType.JSON)
          // Refused before the body is read: an empty one would answer 400.
          .body("{}")
          .when()
          .request(method, path)
          .then()
          .statusCode(403)
          .body("code", equalTo("FORBIDDEN"));
    }
  }

  @Test
  void theMembersOwnSessionIsNotRefused() {
    String token = session(user1, null).access();
    get(token, "/api/calendar/token").statusCode(200);
    given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(204);
  }

  /** Delegation is read on the session, closed by default (docs/LEDGER_*.md API-268). */
  @Test
  void aTokenNamingAGoneSessionIsNeverTheMember() {
    Tokens site = session(admin, null);
    String token = site.access();
    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository.update(
                "revoked = true where refreshTokenHash = ?1",
                TokenUtils.hashToken(site.refresh())));

    given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body("{}")
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(401);
  }

  @ParameterizedTest
  @ValueSource(strings = {APPLICATION, "karoo"})
  void theRestOfTheApiStaysOpen_toAnApplication_andTheDeviceOperationsToAMeter(String client) {
    String token = session(user1, client).access();
    // An application reads the rest with its scopes; a meter is kept to the device operations
    // (docs/LEDGER_*.md SEC-62).
    get(token, "/api/users/me").statusCode(client.equals(APPLICATION) ? 200 : 403);
    get(token, "/api/device/me").statusCode(200);
    get(token, "/api/device/routes").statusCode(200);
  }

  /** Refreshed there, the device would get the site's token, which nothing above refuses. */
  @ParameterizedTest
  @ValueSource(strings = {APPLICATION, "karoo", "garmin"})
  void noDelegatedSessionRefreshesOnTheSite(String client) {
    String refreshToken = session(user1, client).refresh();
    given()
        .header("X-Refresh-Token", refreshToken)
        .contentType(ContentType.JSON)
        .when()
        .post("/api/auth/refresh")
        .then()
        .statusCode(403);
    given()
        .cookie("refresh_token", refreshToken)
        .contentType(ContentType.JSON)
        .when()
        .post("/api/auth/refresh")
        .then()
        .statusCode(403);
  }

  // --- No platform admin bypass ---

  @Test
  void anAdminsApplicationIsNoPlatformAdmin() {
    String members = "/api/teams/" + team1Slug + "/members";

    String site = session(admin, null).access();
    get(site, "/api/admin/users").statusCode(200);
    get(site, members).statusCode(200);

    for (String client : new String[] {APPLICATION, "karoo"}) {
      String delegated = session(admin, client).access();
      get(delegated, "/api/admin/users").statusCode(403);
      get(delegated, members).statusCode(403);
    }
  }

  /**
   * The cookie fallback of the {@code @PermitAll} reads takes any live refresh token, the
   * application's included: an application's cookie is worth nobody there, an anonymous call (the
   * route is not public: 404), docs/LEDGER_*.md API-270.
   */
  @Test
  void anAdminsApplicationIsNoPlatformAdminThroughTheCookieEither() {
    Route route = dataService.createRoute(team1, user1, "Team Route", Visibility.TEAM);
    String path = "/api/teams/" + team1Slug + "/routes/" + route.getSlug();

    given()
        .cookie("refresh_token", session(admin, null).refresh())
        .when()
        .get(path)
        .then()
        .statusCode(200);
    given()
        .cookie("refresh_token", session(admin, APPLICATION).refresh())
        .when()
        .get(path)
        .then()
        .statusCode(404);
  }

  @Test
  void aTileTokenRemembersWhoAskedForIt() {
    assertFalse(mintedTileTokenIsDelegated(session(admin, null).access()));
    assertTrue(mintedTileTokenIsDelegated(session(admin, APPLICATION).access()));
  }

  private boolean mintedTileTokenIsDelegated(String accessToken) {
    String tileToken =
        given()
            .auth()
            .oauth2(accessToken)
            .contentType(ContentType.JSON)
            .when()
            .post("/api/tiles/token")
            .then()
            .statusCode(200)
            .extract()
            .path("token");
    var claims = tileTokenService.verify(tileToken, Instant.now()).orElseThrow();
    assertEquals(admin.getId(), claims.userId());
    return claims.delegated();
  }
}

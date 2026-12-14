package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.auth.TokenSigner;
import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The access tokens the server hands out, decoded (docs/LEDGER_*.md API-268): the target form with
 * the setting on (the test profile), the previous release's plus a {@code kid} with it off. The
 * site's, a paired device's and an application's, at issue and after a refresh.
 */
@QuarkusTest
class AccessTokenFormTest extends AbstractResourceTest {

  private static final String PASSWORD = "mypassword123";
  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  /** The client_id of the application declared in setUp (docs/LEDGER_*.md API-201). */
  private String application;

  @Inject fr.pedalons.util.TestOAuthClients oauthClients;
  @Inject TokenSigner tokenSigner;
  @Inject JwtKeys jwtKeys;
  @Inject AuthSessionRepository authSessionRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    application = oauthClients.declare(user1, "Mon appli", REDIRECT).getClientId();
    tokenSigner.setOidcFormForTest(true);
    dataService.setUserPasswordHash(user1, BcryptUtil.bcryptHash(PASSWORD.toCharArray()));
  }

  @AfterEach
  void restoreTheForm() {
    tokenSigner.setOidcFormForTest(true);
  }

  // --- Reading a token ---

  private static JsonPath part(String jwt, int index) {
    return new JsonPath(
        new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[index]), StandardCharsets.UTF_8));
  }

  private static JsonPath header(String jwt) {
    return part(jwt, 0);
  }

  private static JsonPath payload(String jwt) {
    return part(jwt, 1);
  }

  private String expectedIssuer() {
    return Issuers.of(domain);
  }

  private List<AuthSession> sessionsOf(User user) {
    return QuarkusTransaction.requiringNew()
        .call(() -> authSessionRepository.list("user.id", user.getId()));
  }

  private String idOfTheOnlySessionOf(User user) {
    List<AuthSession> sessions = sessionsOf(user);
    assertEquals(1, sessions.size());
    return TsidUtils.toString(sessions.getFirst().getId());
  }

  // --- The site ---

  private JsonPath login() {
    return given()
        .contentType(ContentType.JSON)
        .body(Map.of("email", EMAIL1, "password", PASSWORD))
        .when()
        .post("/api/auth/login")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  private JsonPath refreshSite(String refreshToken) {
    return given()
        .contentType(ContentType.JSON)
        .cookie("refresh_token", refreshToken)
        .when()
        .post("/api/auth/refresh")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  /** A meter's token opens the device operations, and those only (docs/LEDGER_*.md SEC-62). */
  private void opensTheDeviceApi(String accessToken) {
    given().auth().oauth2(accessToken).when().get("/api/device/me").then().statusCode(200);
  }

  private void opensTheApi(String accessToken) {
    given()
        .auth()
        .oauth2(accessToken)
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200)
        .body("email", equalTo(EMAIL1));
  }

  @Test
  void theSitesToken_isInTheTargetForm_andKeepsItsSessionAfterARefresh() {
    JsonPath login = login();
    String token = login.getString("accessToken");
    String sessionId = idOfTheOnlySessionOf(user1);

    assertEquals("RS256", header(token).getString("alg"));
    assertEquals("at+jwt", header(token).getString("typ"));
    assertEquals(jwtKeys.signingKid(), header(token).getString("kid"));
    JsonPath claims = payload(token);
    assertEquals(expectedIssuer(), claims.getString("iss"));
    assertEquals(TsidUtils.toString(user1.getId()), claims.getString("sub"));
    assertEquals(expectedIssuer() + "/api", claims.getString("aud"));
    assertEquals("pedalons", claims.getString("client_id"));
    assertEquals(sessionId, claims.getString("sid"));
    assertEquals(TsidUtils.toString(user1.getId()), claims.getString("userId"));
    assertEquals(TsidUtils.toString(domain.getId()), claims.getString("domainId"));
    // The target form carries neither the address nor the name (docs/LEDGER_*.md API-270).
    assertNull(claims.get("email"));
    assertNull(claims.get("displayName"));
    assertNull(claims.get("scope"));
    assertNull(claims.get("client"));
    opensTheApi(token);

    String refreshed = refreshSite(login.getString("refreshToken")).getString("accessToken");

    assertEquals(sessionId, payload(refreshed).getString("sid"));
    assertEquals("at+jwt", header(refreshed).getString("typ"));
    opensTheApi(refreshed);
  }

  @Test
  void theSitesToken_withTheSettingOff_isThePreviousFormWithAKid() {
    tokenSigner.setOidcFormForTest(false);

    JsonPath login = login();
    String token = login.getString("accessToken");

    assertEquals("JWT", header(token).getString("typ"));
    assertEquals(jwtKeys.signingKid(), header(token).getString("kid"));
    JsonPath claims = payload(token);
    assertEquals("pedalons", claims.getString("iss"));
    assertEquals(EMAIL1, claims.getString("sub"));
    assertEquals(EMAIL1, claims.getString("email"));
    assertNotNull(claims.getString("displayName"));
    assertNull(claims.get("scope"));
    assertNull(claims.get("aud"));
    assertNull(claims.get("client_id"));
    // A token of the site names no session: the previous release reads one as a delegation.
    assertNull(claims.get("sid"));
    assertNotNull(claims.getString("userId"));
    opensTheApi(token);
    opensTheApi(refreshSite(login.getString("refreshToken")).getString("accessToken"));
  }

  // --- A paired device ---

  private JsonPath pair(String clientId) {
    JsonPath codes =
        given()
            .contentType(ContentType.JSON)
            .body(Map.of("clientId", clientId))
            .when()
            .post("/api/device/oauth/device")
            .then()
            .statusCode(200)
            .extract()
            .jsonPath();
    given()
        .header("X-Forwarded-Host", domain.getDomain())
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(Map.of("userCode", codes.getString("userCode"), "confirmed", true))
        .when()
        .post("/api/device/oauth/complete")
        .then()
        .statusCode(200);
    return given()
        .contentType(ContentType.JSON)
        .body(
            Map.of(
                "grantType",
                "urn:ietf:params:oauth:grant-type:device_code",
                "deviceCode",
                codes.getString("deviceCode")))
        .when()
        .post("/api/device/oauth/token")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  private String deviceSessionId(String clientId) {
    List<AuthSession> sessions =
        sessionsOf(user1).stream().filter(s -> clientId.equals(s.getDeviceClient())).toList();
    assertEquals(1, sessions.size());
    return TsidUtils.toString(sessions.getFirst().getId());
  }

  @Test
  void aPairedDevicesToken_nameItsSessionAndItsClient_andKeepThemAfterARefresh() {
    JsonPath tokens = pair("karoo");
    String token = tokens.getString("accessToken");
    String sessionId = deviceSessionId("karoo");

    assertEquals("at+jwt", header(token).getString("typ"));
    assertEquals(jwtKeys.signingKid(), header(token).getString("kid"));
    JsonPath claims = payload(token);
    assertEquals(expectedIssuer(), claims.getString("iss"));
    assertEquals("karoo", claims.getString("client"));
    assertEquals("karoo", claims.getString("client_id"));
    assertEquals(sessionId, claims.getString("sid"));
    opensTheDeviceApi(token);

    JsonPath refreshed =
        given()
            .contentType(ContentType.JSON)
            .body(
                Map.of(
                    "grantType", "refresh_token", "refreshToken", tokens.getString("refreshToken")))
            .when()
            .post("/api/device/oauth/token")
            .then()
            .statusCode(200)
            .extract()
            .jsonPath();

    JsonPath after = payload(refreshed.getString("accessToken"));
    assertEquals("karoo", after.getString("client"));
    assertEquals(sessionId, after.getString("sid"));
  }

  @Test
  void aPairedDevicesToken_withTheSettingOff_stillNamesItsSession() {
    tokenSigner.setOidcFormForTest(false);

    String token = pair("garmin").getString("accessToken");

    assertEquals("JWT", header(token).getString("typ"));
    JsonPath claims = payload(token);
    assertEquals("pedalons", claims.getString("iss"));
    assertEquals("garmin", claims.getString("client"));
    assertEquals(deviceSessionId("garmin"), claims.getString("sid"));
    assertNull(claims.get("aud"));
    opensTheDeviceApi(token);
  }

  @Test
  void theDeviceEndpoint_doesNotRefreshTheSitesSession() {
    String refreshToken = login().getString("refreshToken");

    given()
        .contentType(ContentType.JSON)
        .body(Map.of("grantType", "refresh_token", "refreshToken", refreshToken))
        .when()
        .post("/api/device/oauth/token")
        .then()
        .statusCode(400)
        .body("code", equalTo("TOKEN_INVALID"));
  }

  // --- An application ---

  private static String challengeOf(String verifier) throws Exception {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString(
            MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
  }

  private JsonPath connect() throws Exception {
    String redirect =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .contentType(ContentType.JSON)
            .body(
                Map.of(
                    "clientId",
                    application,
                    "redirectUri",
                    REDIRECT,
                    "codeChallenge",
                    challengeOf(VERIFIER),
                    "codeChallengeMethod",
                    "S256",
                    "state",
                    "s",
                    "confirmed",
                    true))
            .when()
            .post("/api/oauth/authorize")
            .then()
            .statusCode(200)
            .extract()
            .path("redirectUri");
    String code = redirect.replaceAll(".*[?&]code=([^&]+).*", "$1");
    return given()
        .contentType(ContentType.URLENC)
        .formParams(
            Map.of(
                "grant_type", "authorization_code",
                "code", code,
                "client_id", application,
                "redirect_uri", REDIRECT,
                "code_verifier", VERIFIER))
        .when()
        .post("/api/oauth/token")
        .then()
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  @Test
  void anApplicationsToken_namesItsClientWithoutThePrefix_andItsSession() throws Exception {
    JsonPath tokens = connect();
    String token = tokens.getString("access_token");
    String sessionId = deviceSessionId("oauth:" + application);

    assertEquals("at+jwt", header(token).getString("typ"));
    JsonPath claims = payload(token);
    assertEquals(application, claims.getString("client_id"));
    assertEquals("oauth:" + application, claims.getString("client"));
    assertEquals(sessionId, claims.getString("sid"));
    assertEquals(expectedIssuer() + "/api", claims.getString("aud"));
    opensTheApi(token);

    JsonPath refreshed =
        given()
            .contentType(ContentType.URLENC)
            .formParams(
                Map.of(
                    "grant_type",
                    "refresh_token",
                    "refresh_token",
                    tokens.getString("refresh_token"),
                    "client_id",
                    application))
            .when()
            .post("/api/oauth/token")
            .then()
            .statusCode(200)
            .extract()
            .jsonPath();
    assertEquals(sessionId, payload(refreshed.getString("access_token")).getString("sid"));
  }

  @Test
  void anApplicationsToken_isInTheTargetForm_whateverTheSetting() throws Exception {
    // The previous form puts the address in sub and email and the name in displayName: an
    // application without the email scope would read them in its own token (docs/LEDGER_*.md
    // API-270). The site's, the app's and a counter's tokens keep the form the setting says.
    tokenSigner.setOidcFormForTest(false);

    JsonPath tokens = connect();
    String token = tokens.getString("access_token");

    assertEquals("at+jwt", header(token).getString("typ"));
    JsonPath claims = payload(token);
    assertEquals(expectedIssuer(), claims.getString("iss"));
    assertEquals(TsidUtils.toString(user1.getId()), claims.getString("sub"));
    assertEquals(expectedIssuer() + "/api", claims.getString("aud"));
    assertEquals(application, claims.getString("client_id"));
    assertEquals(deviceSessionId("oauth:" + application), claims.getString("sid"));
    assertNull(claims.get("email"));
    assertNull(claims.get("displayName"));
    assertEquals(tokens.getString("scope"), claims.getString("scope"));
    opensTheApi(token);

    // The site's token, on the same setting, is still of the previous form.
    assertEquals("pedalons", payload(login().getString("accessToken")).getString("iss"));
  }
}

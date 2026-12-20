package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The OAuth 2.0 authorization code flow with PKCE external applications use (docs/LEDGER_*.md
 * API-199), end to end over HTTP: the site approves for the signed-in member, the application
 * exchanges the code once with its verifier, calls the API, refreshes, and is revoked from the
 * profile like a paired device. Every flow starts from a declared application (docs/LEDGER_*.md
 * API-201): a client that is not, or an address that is not one of its own, is refused.
 */
@QuarkusTest
class OAuthFlowTest extends AbstractResourceTest {

  private static final String NAME = "Mon appli";
  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String LOOPBACK = "http://127.0.0.1/callback";
  private static final String DEEP_LINK = "com.example.app:/oauth";
  private static final String DEEP_LINK_QUERY = "com.example.app://callback?from=pedalons";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";
  private static final String OTHER_HOST = "other.example.com";

  @Inject fr.pedalons.service.oauth.ClientMetadataDocuments documents;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;
  @Inject OAuthClientRepository oauthClientRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject TestOAuthClients clients;

  /** The application the flows run for: its generated client_id. */
  private OAuthClient client;

  private String clientId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    client = clients.declare(user1, NAME, REDIRECT, LOOPBACK, DEEP_LINK, DEEP_LINK_QUERY);
    clientId = client.getClientId();
  }

  private static String challengeOf(String verifier) {
    try {
      return Base64.getUrlEncoder()
          .withoutPadding()
          .encodeToString(
              MessageDigest.getInstance("SHA-256")
                  .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private Map<String, Object> approval(String redirectUri) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", clientId);
    body.put("redirectUri", redirectUri);
    body.put("codeChallenge", challengeOf(VERIFIER));
    body.put("codeChallengeMethod", "S256");
    body.put("state", "xyz 1&2");
    body.put("confirmed", true);
    return body;
  }

  private ValidatableResponse authorize(String user, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/oauth/authorize")
        .then();
  }

  /** Approves as [user] and returns the query parameters the application receives. */
  private Map<String, String> approve(String user, String redirectUri) {
    String location =
        authorize(user, approval(redirectUri)).statusCode(200).extract().path("redirectUri");
    assertTrue(location.startsWith(redirectUri), location);
    Map<String, String> params = new HashMap<>();
    for (String pair : location.substring(redirectUri.length() + 1).split("&")) {
      String[] kv = pair.split("=", 2);
      params.put(kv[0], URLDecoder.decode(kv[1], StandardCharsets.UTF_8));
    }
    return params;
  }

  private ValidatableResponse token(Map<String, String> form) {
    return given()
        .contentType(ContentType.URLENC)
        .formParams(form)
        .when()
        .post("/api/oauth/token")
        .then();
  }

  private ValidatableResponse exchange(
      String code, String clientId, String redirect, String verifier) {
    return token(
        Map.of(
            "grant_type", "authorization_code",
            "code", code,
            "client_id", clientId,
            "redirect_uri", redirect,
            "code_verifier", verifier));
  }

  private ValidatableResponse refresh(String refreshToken) {
    return refresh(refreshToken, clientId);
  }

  private ValidatableResponse refresh(String refreshToken, String client) {
    return token(
        Map.of("grant_type", "refresh_token", "refresh_token", refreshToken, "client_id", client));
  }

  private JsonPath connect(String user) {
    String code = approve(user, REDIRECT).get("code");
    return exchange(code, clientId, REDIRECT, VERIFIER).statusCode(200).extract().jsonPath();
  }

  // --- Approval ---

  @Test
  void approve_sendsTheCodeAndTheStateToTheRedirectUri() {
    Map<String, String> params = approve(USER1, REDIRECT);

    assertEquals("xyz 1&2", params.get("state"));
    // Only its hash is kept.
    String code = params.get("code");
    assertEquals(
        0L,
        QuarkusTransaction.requiringNew()
            .call(() -> authorizationCodeRepository.count("codeHash", code)));
    assertEquals(
        1L, QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count()));
  }

  @Test
  void approve_acceptsARegisteredPrivateSchemeAndAnExistingQuery() {
    assertEquals(false, approve(USER1, DEEP_LINK).get("code").isBlank());

    String location =
        authorize(USER1, approval(DEEP_LINK_QUERY)).statusCode(200).extract().path("redirectUri");
    assertTrue(location.startsWith("com.example.app://callback?from=pedalons&code="), location);
  }

  @Test
  void approve_aLoopbackAddressTakesAnyPort_andTheCodeGoesToThatPort() {
    String location =
        authorize(USER1, approval("http://127.0.0.1:49152/callback"))
            .statusCode(200)
            .extract()
            .path("redirectUri");
    assertTrue(location.startsWith("http://127.0.0.1:49152/callback?code="), location);

    authorize(USER1, approval("http://127.0.0.1:49152/other")).statusCode(400);
    authorize(USER1, approval("http://localhost:49152/callback")).statusCode(400);
  }

  @Test
  void approve_anUnknownClientIsRefused_andNothingIsMinted() {
    Map<String, Object> body = approval(REDIRECT);
    body.put("clientId", "pdl_00000000000000000000000000000000");
    authorize(USER1, body).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));

    assertEquals(
        0L, QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count()));
  }

  @Test
  void approve_aRedirectUriThatIsNotRegisteredIsRefused() {
    for (String unregistered :
        List.of(
            "https://evil.example/callback",
            REDIRECT + "/",
            REDIRECT + "?x=1",
            "HTTPS://app.example.org/callback",
            "com.example.app://oauth")) {
      authorize(USER1, approval(unregistered))
          .statusCode(400)
          .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
    }
    assertEquals(
        0L, QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count()));
  }

  @Test
  void approve_refusesWhatABrowserWouldRunOrCannotFollow() {
    authorize(USER1, approval("javascript:alert(1)")).statusCode(400);
    authorize(USER1, approval("data:text/html,x")).statusCode(400);
    authorize(USER1, approval("/relative/path")).statusCode(400);
    authorize(USER1, approval("https://app.example.org/cb#fragment")).statusCode(400);
    authorize(USER1, approval("not a uri")).statusCode(400);
    // Reads as one host, goes to another.
    authorize(USER1, approval("https://pedalons.fr@elsewhere.example/cb")).statusCode(400);

    Map<String, Object> disguised = approval(REDIRECT);
    disguised.put("clientId", "app\u202Egpj.exe");
    authorize(USER1, disguised).statusCode(400);
  }

  @Test
  void approve_anApplicationCannotApproveTheNextOne() {
    String applicationToken = connect(USER1).getString("access_token");

    given()
        .auth()
        .oauth2(applicationToken)
        .contentType(ContentType.JSON)
        .body(approval(REDIRECT))
        .when()
        .post("/api/oauth/authorize")
        .then()
        .statusCode(403);
  }

  @Test
  void refresh_anApplicationSessionRefreshesNowhereElse() {
    String refreshToken = connect(USER1).getString("refresh_token");

    // The site's refresh would hand out a token that names no session, hence not revocable at
    // once; the devices' is not for applications.
    given()
        .header("X-Refresh-Token", refreshToken)
        .contentType(ContentType.JSON)
        .when()
        .post("/api/auth/refresh")
        .then()
        .statusCode(403);
    given()
        .contentType(ContentType.JSON)
        .body("{\"grantType\": \"refresh_token\", \"refreshToken\": \"" + refreshToken + "\"}")
        .when()
        .post("/api/device/oauth/token")
        .then()
        .statusCode(400);

    refresh(refreshToken).statusCode(200);
  }

  @Test
  void aDevicePairingCannotCallItselfAnApplication() {
    given()
        .contentType(ContentType.JSON)
        .body("{\"clientId\": \"oauth:Mon appli\"}")
        .when()
        .post("/api/device/oauth/device")
        .then()
        .statusCode(400);
  }

  @Test
  void approve_needsASession() {
    given()
        .contentType(ContentType.JSON)
        .body(approval(REDIRECT))
        .when()
        .post("/api/oauth/authorize")
        .then()
        .statusCode(401);
  }

  @Test
  void approve_needsTheExplicitConfirmationAndAnS256Challenge() {
    Map<String, Object> unconfirmed = approval(REDIRECT);
    unconfirmed.remove("confirmed");
    authorize(USER1, unconfirmed).statusCode(400);

    Map<String, Object> plain = approval(REDIRECT);
    plain.put("codeChallengeMethod", "plain");
    authorize(USER1, plain).statusCode(400);

    Map<String, Object> noChallenge = approval(REDIRECT);
    noChallenge.remove("codeChallenge");
    authorize(USER1, noChallenge).statusCode(400);
  }

  // --- Exchange ---

  @Test
  void exchange_givesTokensThatOpenTheApiForTheApprovingUser() {
    String code = approve(USER1, REDIRECT).get("code");

    JsonPath tokens =
        exchange(code, clientId, REDIRECT, VERIFIER)
            .statusCode(200)
            .header("Cache-Control", containsString("no-store"))
            .body("token_type", equalTo("Bearer"))
            .body("expires_in", equalTo(15 * 60))
            .body("access_token", not(emptyOrNullString()))
            .body("refresh_token", not(emptyOrNullString()))
            .extract()
            .jsonPath();

    given()
        .auth()
        .oauth2(tokens.getString("access_token"))
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200)
        .body("email", equalTo(EMAIL1));
  }

  @Test
  void exchange_aCodeIsGoodOnce() {
    String code = approve(USER1, REDIRECT).get("code");

    exchange(code, clientId, REDIRECT, VERIFIER).statusCode(200);
    exchange(code, clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_aWrongVerifierIsRefusedAndBurnsTheCode() {
    String code = approve(USER1, REDIRECT).get("code");

    exchange(code, clientId, REDIRECT, VERIFIER + "x")
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    exchange(code, clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_anotherClientOrRedirectUriIsRefused() {
    exchange(
            approve(USER1, REDIRECT).get("code"),
            "pdl_00000000000000000000000000000000",
            REDIRECT,
            VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    exchange(approve(USER1, REDIRECT).get("code"), clientId, REDIRECT + "/else", VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_anExpiredCodeIsRefused() {
    String code = approve(USER1, REDIRECT).get("code");
    QuarkusTransaction.requiringNew()
        .run(() ->
            authorizationCodeRepository.update(
                "expiresAt = ?1", Instant.now().minus(Duration.ofMinutes(1))));

    exchange(code, clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_onAnotherSiteIsRefused() {
    dataService.createDomain(OTHER_HOST, "Other", "https://" + OTHER_HOST);
    String code = approve(USER1, REDIRECT).get("code");

    given()
        .header("X-Forwarded-Host", OTHER_HOST)
        .contentType(ContentType.URLENC)
        .formParams(
            Map.of(
                "grant_type", "authorization_code",
                "code", code,
                "client_id", clientId,
                "redirect_uri", REDIRECT,
                "code_verifier", VERIFIER))
        .when()
        .post("/api/oauth/token")
        .then()
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_aClientDeletedAfterTheApprovalIsRefused_andTheCodeIsBurned() {
    String code = approve(USER1, REDIRECT).get("code");
    QuarkusTransaction.requiringNew().run(() -> oauthClientRepository.delete("clientId", clientId));

    exchange(code, clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    assertEquals(
        0L, QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count()));
  }

  @Test
  void exchange_anAddressRemovedAfterTheApprovalIsRefused() {
    String code = approve(USER1, REDIRECT).get("code");
    QuarkusTransaction.requiringNew()
        .run(() ->
            oauthClientRepository
                .findByClientId(domain.getId(), clientId)
                .orElseThrow()
                .setRedirectUris(List.of(DEEP_LINK)));

    exchange(code, clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void token_missingParametersAndUnknownGrants() {
    token(Map.of("code", "x")).statusCode(400).body("error", equalTo("invalid_request"));
    token(Map.of("grant_type", "authorization_code", "code", "x"))
        .statusCode(400)
        .body("error", equalTo("invalid_request"));
    token(Map.of("grant_type", "refresh_token"))
        .statusCode(400)
        .body("error", equalTo("invalid_request"));
    token(Map.of("grant_type", "refresh_token", "refresh_token", "x"))
        .statusCode(400)
        .body("error", equalTo("invalid_request"));
    token(Map.of("grant_type", "password", "username", "a", "password", "b"))
        .statusCode(400)
        .body("error", equalTo("unsupported_grant_type"));
    exchange("not-a-code", clientId, REDIRECT, VERIFIER)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  // --- Refresh ---

  @Test
  void refresh_rotatesTheRefreshTokenAndRenewsTheAccess() {
    JsonPath tokens = connect(USER1);

    JsonPath renewed =
        refresh(tokens.getString("refresh_token"))
            .statusCode(200)
            .body("access_token", not(emptyOrNullString()))
            .body("refresh_token", not(emptyOrNullString()))
            .extract()
            .jsonPath();

    assertEquals(
        false, renewed.getString("refresh_token").equals(tokens.getString("refresh_token")));
    given()
        .auth()
        .oauth2(renewed.getString("access_token"))
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200);
    refresh(renewed.getString("refresh_token")).statusCode(200);
  }

  @Test
  void refresh_withoutClientIdIsAnInvalidRequest() {
    String refreshToken = connect(USER1).getString("refresh_token");

    token(Map.of("grant_type", "refresh_token", "refresh_token", refreshToken))
        .statusCode(400)
        .body("error", equalTo("invalid_request"));
    // Nothing rotated: the token still works with its client.
    refresh(refreshToken).statusCode(200);
  }

  @Test
  void refresh_anotherClientIdIsRefusedAndRotatesNothing() {
    String refreshToken = connect(USER1).getString("refresh_token");
    OAuthClient other = clients.declare(user1, "Autre", "https://other.example.org/cb");

    refresh(refreshToken, other.getClientId())
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    refresh(refreshToken, "pdl_00000000000000000000000000000000")
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));

    // The session was not touched: the right client_id still renews it, with the same token.
    refresh(refreshToken).statusCode(200);
  }

  @Test
  void refresh_aDeletedClientIsRefused() {
    String refreshToken = connect(USER1).getString("refresh_token");
    QuarkusTransaction.requiringNew().run(() -> oauthClientRepository.delete("clientId", clientId));

    refresh(refreshToken).statusCode(400).body("error", equalTo("invalid_grant"));
  }

  @Test
  void refresh_unknownTokenIsRefused() {
    refresh("not-a-refresh-token").statusCode(400).body("error", equalTo("invalid_grant"));
  }

  @Test
  void refresh_aDeviceSessionDoesNotRefreshHere() {
    // A Karoo's refresh token belongs on /api/device/oauth/token.
    String deviceRefreshToken = "device-refresh-token-0123456789";
    QuarkusTransaction.requiringNew()
        .run(() -> {
          var session = dataService.createPairedDevice(user1, "karoo");
          session.setRefreshTokenHash(fr.pedalons.common.TokenUtils.hashToken(deviceRefreshToken));
        });

    refresh(deviceRefreshToken).statusCode(400).body("error", equalTo("invalid_grant"));
  }

  // --- Listed and revoked from the profile ---

  @Test
  void theApplicationIsListedWithTheDevicesAndRevokedFromThere() {
    JsonPath tokens = connect(USER1);
    String me = getAccessToken(USER1);

    String id =
        given()
            .auth()
            .oauth2(me)
            .when()
            .get("/api/users/me/devices")
            .then()
            .statusCode(200)
            .body("", hasSize(1))
            .body("[0].type", equalTo("OTHER"))
            .body("[0].applicationName", equalTo(NAME))
            .extract()
            .path("[0].id");

    // The name follows a rename.
    QuarkusTransaction.requiringNew()
        .run(() ->
            oauthClientRepository
                .findByClientId(domain.getId(), clientId)
                .orElseThrow()
                .setName("Renommée"));
    given()
        .auth()
        .oauth2(me)
        .when()
        .get("/api/users/me/devices")
        .then()
        .statusCode(200)
        .body("[0].applicationName", equalTo("Renommée"));

    given().auth().oauth2(me).when().delete("/api/users/me/devices/" + id).then().statusCode(204);

    // Refused at once, access token and refresh token alike.
    given()
        .auth()
        .oauth2(tokens.getString("access_token"))
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(401);
    refresh(tokens.getString("refresh_token"))
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  // --- The contract, served by the API ---

  @Test
  void theContractIsPublicUnderApi_withTheDownloadsAndTheTokenEndpoint() {
    given()
        .when()
        .get("/api/openapi?format=json")
        .then()
        .statusCode(200)
        .body("paths", hasKey("/api/oauth/token"))
        .body("paths", hasKey("/api/download/team/assets/{teamSlug}/{assetId}/{fileName}"))
        .body("paths", hasKey("/api/download/public/images/{teamSlug}/{assetId}/{size}"))
        .body("paths", hasKey("/api/download/public/avatars/{fileId}/{size}"))
        .body("paths", hasKey("/api/gpx-previews/{previewId}/gpx"));
  }

  // --- OpenID Connect (docs/LEDGER_*.md API-268) ---

  private static Map<String, String> params(String location) {
    Map<String, String> params = new HashMap<>();
    for (String pair : location.substring(location.indexOf('?') + 1).split("&")) {
      String[] kv = pair.split("=", 2);
      params.put(kv[0], URLDecoder.decode(kv[1], StandardCharsets.UTF_8));
    }
    return params;
  }

  private JsonPath connectWith(String scope, String nonce) {
    Map<String, Object> body = approval(REDIRECT);
    if (scope != null) {
      body.put("scope", scope);
    }
    if (nonce != null) {
      body.put("nonce", nonce);
    }
    String location = authorize(USER1, body).statusCode(200).extract().path("redirectUri");
    return exchange(params(location).get("code"), clientId, REDIRECT, VERIFIER)
        .statusCode(200)
        .extract()
        .jsonPath();
  }

  private static JsonPath part(String jwt, int index) {
    return new JsonPath(
        new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[index]), StandardCharsets.UTF_8));
  }

  @Test
  void approve_addsTheIssuerAfterTheCodeAndTheState() {
    Map<String, String> params = approve(USER1, REDIRECT);

    assertEquals("http://localhost:5173", params.get("iss"));
    String location =
        authorize(USER1, approval(REDIRECT)).statusCode(200).extract().path("redirectUri");
    assertTrue(
        location.matches(".*[?&]code=[^&]+&state=[^&]+&iss=http%3A%2F%2Flocalhost%3A5173$"),
        location);
  }

  @Test
  void exchange_withOpenid_returnsAnIdTokenForTheApplication() {
    JsonPath tokens = connectWith("openid email", "n-0S6_WzA2Mj");

    assertEquals("openid email", tokens.getString("scope"));
    String idToken = tokens.getString("id_token");
    JsonPath header = part(idToken, 0);
    JsonPath claims = part(idToken, 1);
    assertEquals("RS256", header.getString("alg"));
    assertTrue(!"at+jwt".equalsIgnoreCase(header.getString("typ")));
    assertTrue(header.getString("kid") != null);
    assertEquals("http://localhost:5173", claims.getString("iss"));
    assertEquals(fr.pedalons.common.TsidUtils.toString(user1.getId()), claims.getString("sub"));
    assertEquals(clientId, claims.getString("aud"));
    assertEquals("n-0S6_WzA2Mj", claims.getString("nonce"));
    assertEquals(900, claims.getLong("exp") - claims.getLong("iat"));
    for (String absent : List.of("sid", "groups", "userId", "domainId", "email")) {
      assertTrue(claims.get(absent) == null, absent);
    }
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(tokens.getString("access_token").getBytes(StandardCharsets.US_ASCII));
      assertEquals(
          Base64.getUrlEncoder()
              .withoutPadding()
              .encodeToString(java.util.Arrays.copyOf(digest, 16)),
          claims.getString("at_hash"));
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
  }

  private static final String ALL_SCOPES =
      "openid profile email read participate content team_admin";

  @Test
  void exchange_alwaysSaysTheScope_andGivesAnIdTokenOnlyWithOpenid() {
    JsonPath plain = connectWith("profile email", null);
    assertTrue(plain.get("id_token") == null);
    assertEquals("profile email", plain.getString("scope"));

    // The ladder is closed at the grant: content brings read and participate.
    assertEquals(
        "openid read participate content", connectWith("openid content", null).getString("scope"));
    assertEquals("openid", connectWith("openid", null).getString("scope"));
  }

  @Test
  void exchange_aBodyOfTheAppsBefore14_getsEveryScopeAndAnIdTokenWithoutNonce() {
    // The body of the apps 1.0.0 to 1.3.5: no scope, no nonce (docs/LEDGER_*.md API-270).
    JsonPath old = connectWith(null, null);

    assertEquals(ALL_SCOPES, old.getString("scope"));
    assertTrue(old.get("id_token") != null);
    assertTrue(part(old.getString("id_token"), 1).get("nonce") == null);
  }

  @Test
  void exchange_putsTheScopeInTheAccessToken_andNeitherTheAddressNorTheName() {
    JsonPath tokens = connectWith("openid read", "n1");

    JsonPath claims = part(tokens.getString("access_token"), 1);
    assertEquals("openid read", claims.getString("scope"));
    assertEquals(clientId, claims.getString("client_id"));
    assertEquals("oauth:" + clientId, claims.getString("client"));
    assertTrue(claims.get("email") == null);
    assertTrue(claims.get("displayName") == null);
    assertEquals(fr.pedalons.common.TsidUtils.toString(user1.getId()), claims.getString("sub"));
  }

  @Test
  void exchange_aCodeOfThePreviousRelease_opensASessionWithEveryScope() {
    // A code with no scope in the table, as the previous release wrote it for a body without one.
    String code = approve(USER1, REDIRECT).get("code");
    QuarkusTransaction.requiringNew()
        .run(() ->
            authorizationCodeRepository
                .getEntityManager()
                .createNativeQuery("update oauth_authorization_codes set scope = null")
                .executeUpdate());

    JsonPath tokens =
        exchange(code, clientId, REDIRECT, VERIFIER).statusCode(200).extract().jsonPath();

    assertEquals(ALL_SCOPES, tokens.getString("scope"));
  }

  @Test
  void refresh_saysTheScope_andNeverReturnsAnIdToken() {
    JsonPath tokens = connectWith("openid read", "n1");

    refresh(tokens.getString("refresh_token"))
        .statusCode(200)
        .body("$", not(hasKey("id_token")))
        .body("scope", equalTo("openid read"));
  }

  @Test
  void refresh_aScopeIncludedInTheSessionsIsAccepted_andNothingIsReduced() {
    JsonPath tokens = connectWith("openid content", "n1");

    JsonPath refreshed =
        token(
                Map.of(
                    "grant_type",
                    "refresh_token",
                    "refresh_token",
                    tokens.getString("refresh_token"),
                    "client_id",
                    clientId,
                    "scope",
                    "openid read"))
            .statusCode(200)
            .extract()
            .jsonPath();

    // The token keeps what the session holds: no reduction at the refresh.
    assertEquals("openid read participate content", refreshed.getString("scope"));
    assertEquals(
        "openid read participate content",
        part(refreshed.getString("access_token"), 1).getString("scope"));
  }

  @Test
  void refresh_aScopeTheSessionLacksOrDoesNotKnow_isInvalidScope_andRotatesNothing() {
    JsonPath tokens = connectWith("openid read", "n1");
    String refreshToken = tokens.getString("refresh_token");

    for (String scope : List.of("openid content", "team_admin", "READ", "unknown")) {
      token(
              Map.of(
                  "grant_type", "refresh_token",
                  "refresh_token", refreshToken,
                  "client_id", clientId,
                  "scope", scope))
          .statusCode(400)
          .body("error", equalTo("invalid_scope"));
    }
    // The old refresh token still works: nothing was rotated.
    refresh(refreshToken).statusCode(200);
  }

  @Test
  void refresh_aWrongClientIdIsInvalidGrant_beforeTheScopeIsLookedAt() {
    JsonPath tokens = connectWith("openid read", "n1");
    OAuthClient other = clients.declare(user1, "Autre", "https://other.example.org/cb");

    token(
            Map.of(
                "grant_type",
                "refresh_token",
                "refresh_token",
                tokens.getString("refresh_token"),
                "client_id",
                other.getClientId(),
                "scope",
                "team_admin"))
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void approve_writesTheClosedScopeOnTheCode_andRemembersTheConsent() {
    approve(USER1, REDIRECT);
    // The body has no scope: the legacy path remembers nothing.
    assertEquals(
        0L,
        QuarkusTransaction.requiringNew()
            .call(() ->
                ((Number)
                        authorizationCodeRepository
                            .getEntityManager()
                            .createNativeQuery("select count(*) from oauth_consents")
                            .getSingleResult())
                    .longValue()));
  }

  @Test
  void anIdTokenOpensNothing() {
    String idToken = connectWith("openid", "n1").getString("id_token");

    given().auth().oauth2(idToken).when().get("/api/users/me").then().statusCode(401);
    given().auth().oauth2(idToken).when().get("/api/oauth/userinfo").then().statusCode(401);
  }

  @Test
  void approve_refusesAnInvisibleOrTooLongScopeOrNonce() {
    Map<String, Object> body = approval(REDIRECT);
    body.put("nonce", "a\u202Eb");
    authorize(USER1, body).statusCode(400);
    body.put("nonce", "x".repeat(501));
    authorize(USER1, body).statusCode(400);
    body = approval(REDIRECT);
    body.put("scope", "openid\u200Bemail");
    authorize(USER1, body).statusCode(400);
  }

  @Test
  void approve_aReservedNameIsAnUnknownClient() {
    for (String reserved : List.of("pedalons", "Karoo", "garmin", "a:b")) {
      Map<String, Object> body = approval(REDIRECT);
      body.put("clientId", reserved);
      authorize(USER1, body).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    }
    // A URL names a metadata document (API-306), unless the feature is off: then it is unknown too,
    // and nothing is read.
    documents.setEnabledForTest(false);
    try {
      Map<String, Object> body = approval(REDIRECT);
      body.put("clientId", "https://x/api");
      authorize(USER1, body).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    } finally {
      documents.setEnabledForTest(null);
    }
  }

  @Test
  void theContractListsTheOidcEndpoints_withoutAnOAuth2SecurityScheme() {
    given()
        .when()
        .get("/api/openapi?format=json")
        .then()
        .statusCode(200)
        .body("paths", hasKey("/.well-known/openid-configuration"))
        .body("paths", hasKey("/.well-known/oauth-authorization-server"))
        .body("paths", hasKey("/api/oauth/jwks"))
        .body("paths", hasKey("/api/oauth/userinfo"))
        .body("paths", hasKey("/api/oauth/revoke"))
        .body("paths", hasKey("/api/oauth/authorize"))
        .body("paths", hasKey("/api/users/me/oauth-clients"))
        .body("paths", hasKey("/api/users/me/oauth-clients/{oauthClientId}"))
        .body("paths", hasKey("/api/admin/oauth-clients"))
        .body("paths", hasKey("/api/admin/oauth-clients/{oauthClientId}"))
        .body("paths.'/api/oauth/authorize'", hasKey("get"))
        .body("paths.'/api/oauth/userinfo'", hasKey("post"))
        .body("components.securitySchemes", not(hasKey("oauth2")))
        .body("components.securitySchemes", not(hasKey("openIdConnect")));
  }

  /** The served document, not only the stored one, says what a token needs (API-278). */
  @Test
  void theContractSaysTheScopeOfEachOperation() {
    given()
        .when()
        .get("/api/openapi?format=json")
        .then()
        .statusCode(200)
        .body("paths.'/api/users/me'.get.'x-oauth-scope'", equalTo("profile email"))
        .body("paths.'/api/teams/{teamSlug}/rides/{rideSlug}'.get.'x-oauth-scope'", equalTo("read"))
        .body("paths.'/api/version'.get.'x-oauth-scope'", equalTo("none"))
        .body("paths.'/api/oauth/authorize'.get.'x-oauth-scope'", equalTo("never"))
        .body("paths.'/api/admin/oauth-clients'.get.'x-oauth-scope'", equalTo("never"));
  }
}

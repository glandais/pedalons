package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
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
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The built-in client « Pédalons MCP », in no table (docs/LEDGER_*.md API-307). */
@QuarkusTest
class BuiltinOAuthClientTest extends AbstractResourceTest {

  private static final String CLIENT = "pedalons:mcp";
  private static final String REDIRECT = "http://127.0.0.1:53111/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  @Inject AuthSessionRepository sessions;
  @Inject OAuthAuthorizationCodeRepository codes;
  @Inject OAuthConsentRepository consents;
  @Inject TestOAuthClients clients;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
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

  private ValidatableResponse describe(String clientId, String redirect, String scope) {
    var request =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .queryParam("response_type", "code")
            .queryParam("client_id", clientId)
            .queryParam("redirect_uri", redirect)
            .queryParam("code_challenge", challengeOf(VERIFIER))
            .queryParam("code_challenge_method", "S256");
    if (scope != null) {
      request = request.queryParam("scope", scope);
    }
    return request.when().get("/api/oauth/authorize").then();
  }

  private ValidatableResponse approveRaw(String redirect, String scope, boolean remembered) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", CLIENT);
    body.put("redirectUri", redirect);
    body.put("codeChallenge", challengeOf(VERIFIER));
    body.put("codeChallengeMethod", "S256");
    body.put("confirmed", true);
    if (scope != null) {
      body.put("scope", scope);
    }
    if (remembered) {
      body.put("remembered", true);
    }
    return given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/oauth/authorize")
        .then();
  }

  private String approve(String scope) {
    String location =
        approveRaw(REDIRECT, scope, false).statusCode(200).extract().path("redirectUri");
    for (String pair : location.substring(location.indexOf('?') + 1).split("&")) {
      String[] kv = pair.split("=", 2);
      if (kv[0].equals("code")) {
        return URLDecoder.decode(kv[1], StandardCharsets.UTF_8);
      }
    }
    throw new IllegalStateException(location);
  }

  private ValidatableResponse token(Map<String, String> form) {
    return given()
        .contentType(ContentType.URLENC)
        .formParams(form)
        .when()
        .post("/api/oauth/token")
        .then();
  }

  private ValidatableResponse exchange(String code) {
    return token(
        Map.of(
            "grant_type", "authorization_code",
            "code", code,
            "client_id", CLIENT,
            "redirect_uri", REDIRECT,
            "code_verifier", VERIFIER));
  }

  private ValidatableResponse refresh(String refreshToken, String clientId) {
    return token(
        Map.of(
            "grant_type", "refresh_token",
            "refresh_token", refreshToken,
            "client_id", clientId));
  }

  private static JsonPath payload(String jwt) {
    return JsonPath.from(
        new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[1]), StandardCharsets.UTF_8));
  }

  // --- Reading the request ---

  @Test
  void describe_showsTheBuiltInClient() {
    describe(CLIENT, REDIRECT, "read")
        .statusCode(200)
        .body("applicationName", equalTo("Pédalons MCP"))
        .body("clientId", equalTo(CLIENT))
        .body("clientKind", equalTo("BUILTIN"))
        .body("redirectKind", equalTo("LOOPBACK"))
        .body("decision", equalTo("ASK"))
        .body("remembersConsent", equalTo(false));
  }

  @Test
  void describe_theIpv6LoopbackIsAccepted() {
    describe(CLIENT, "http://[::1]:53111/callback", "read").statusCode(200);
  }

  @Test
  void describe_anyOtherReturnAddressIsRefused() {
    for (String redirect :
        List.of(
            "http://localhost:53111/callback",
            "https://127.0.0.1/callback",
            "http://127.0.0.1:53111/other",
            "http://127.0.0.1:53111/callback/",
            "http://127.0.0.1:0/callback",
            "http://127.0.0.1:65536/callback")) {
      describe(CLIENT, redirect, "read")
          .statusCode(400)
          .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
    }
  }

  @Test
  void describe_theClientIdIsExact() {
    describe("Pedalons:MCP", REDIRECT, "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    describe("pedalons:mcp x", REDIRECT, "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
  }

  @Test
  void aScopeIsAlwaysRequired_noLegacyPath() {
    describe(CLIENT, REDIRECT, null).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
    approveRaw(REDIRECT, null, false).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
  }

  // --- Approving ---

  @Test
  void approve_remembersNothing_andTheScreenComesBack() {
    approve("read");
    assertEquals(0L, QuarkusTransaction.requiringNew().call(() -> consents.count()));
    describe(CLIENT, REDIRECT, "read").statusCode(200).body("decision", equalTo("ASK"));
    approveRaw(REDIRECT, "read", true)
        .statusCode(400)
        .body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
  }

  @Test
  void newScopes_areTheOnesNoLiveAccessHolds() {
    describe(CLIENT, REDIRECT, "read participate")
        .body("newScopes", contains("READ", "PARTICIPATE"));
    exchange(approve("read")).statusCode(200);
    describe(CLIENT, REDIRECT, "read participate").body("newScopes", contains("PARTICIPATE"));
  }

  @Test
  void aMemberWithTenDeclaredApplicationsStillGetsACode() {
    for (int i = 0; i < 10; i++) {
      clients.declare(user1, "App " + i, "https://app" + i + ".example.org/cb");
    }
    approve("read");
  }

  // --- Exchange, refresh, revocation ---

  @Test
  void exchange_opensASessionOfTheBuiltInClient() {
    JsonPath tokens = exchange(approve("openid read")).statusCode(200).extract().jsonPath();
    List<AuthSession> all = QuarkusTransaction.requiringNew().call(() -> sessions.listAll());
    assertTrue(all.stream().anyMatch(s -> "oauth:pedalons:mcp".equals(s.getDeviceClient())));
    assertEquals(CLIENT, payload(tokens.getString("access_token")).getString("client_id"));
    assertEquals(CLIENT, payload(tokens.getString("id_token")).getString("aud"));
  }

  @Test
  void refresh_worksForTheBuiltInClient_andNotForAnother() {
    clients.declare(user1, "Autre", "https://autre.example.org/cb");
    JsonPath tokens = exchange(approve("read")).statusCode(200).extract().jsonPath();
    String refresh = tokens.getString("refresh_token");
    refresh(refresh, "pdl_00000000000000000000000000000000")
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    // Nothing rotated: the right client still refreshes with the same token.
    refresh(refresh, CLIENT).statusCode(200);
  }

  @Test
  void revoke_byTheApplication_endsTheAccess() {
    JsonPath tokens = exchange(approve("read")).statusCode(200).extract().jsonPath();
    given()
        .contentType(ContentType.URLENC)
        .formParams(Map.of("token", tokens.getString("refresh_token"), "client_id", CLIENT))
        .when()
        .post("/api/oauth/revoke")
        .then()
        .statusCode(200);
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(x -> "oauth:pedalons:mcp".equals(x.getDeviceClient()))
                    .allMatch(AuthSession::isRevoked)));
  }

  @Test
  void anAliasCode_isNeverRedeemedAtTheTokenEndpoint() {
    // The internal client of the central sign-in shares the codes table: the public endpoint
    // must never resolve it (docs/LEDGER_*.md API-307).
    String clientId = "alias:0000000000abc";
    QuarkusTransaction.requiringNew()
        .run(() -> {
          OAuthAuthorizationCode code =
              new OAuthAuthorizationCode(
                  fr.pedalons.common.TokenUtils.hashToken("alias-code"),
                  clientId,
                  "https://alias.example.org/cb",
                  challengeOf(VERIFIER),
                  domain.getId(),
                  user1,
                  java.time.Instant.now().plusSeconds(300));
          code.setScope("read");
          codes.persist(code);
        });
    token(
            Map.of(
                "grant_type", "authorization_code",
                "code", "alias-code",
                "client_id", clientId,
                "redirect_uri", "https://alias.example.org/cb",
                "code_verifier", VERIFIER))
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  // --- Lists ---

  @Test
  void authorizedApplications_listsAndRevokesTheBuiltInClient() {
    exchange(approve("read")).statusCode(200);
    String user = getAccessToken(USER1);
    given()
        .auth()
        .oauth2(user)
        .when()
        .get("/api/users/me/authorized-applications")
        .then()
        .statusCode(200)
        .body("", hasSize(1))
        .body("[0].clientId", equalTo(CLIENT))
        .body("[0].applicationName", equalTo("Pédalons MCP"))
        .body("[0].clientKind", equalTo("BUILTIN"))
        .body("[0].remembered", equalTo(false));
    given()
        .auth()
        .oauth2(user)
        .when()
        .get("/api/users/me/devices")
        .then()
        .statusCode(200)
        .body("[0].applicationName", equalTo("Pédalons MCP"));
    String pending = approve("read");
    given()
        .auth()
        .oauth2(user)
        .when()
        .delete("/api/users/me/authorized-applications/" + CLIENT)
        .then()
        .statusCode(204);
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(x -> "oauth:pedalons:mcp".equals(x.getDeviceClient()))
                    .allMatch(AuthSession::isRevoked)));
    assertTrue(QuarkusTransaction.requiringNew().call(() -> codes.listAll()).isEmpty());
    assertFalse(pending.isEmpty());
  }

  // --- The nightly sweep ---

  @Test
  void sweep_leavesInternalClients_andStillRevokesAnOrphanDeclaredOne() {
    AuthSession builtin = newSession("oauth:" + CLIENT);
    AuthSession document = newSession("oauth:https://client.example.org/meta.json");
    AuthSession orphan = newSession("oauth:pdl_00000000000000000000000000000000");
    QuarkusTransaction.requiringNew().run(() -> sessions.revokeOrphanOAuthSessions());
    assertFalse(isRevoked(builtin));
    assertFalse(isRevoked(document));
    assertTrue(isRevoked(orphan));
  }

  private AuthSession newSession(String deviceClient) {
    String token = testTokens.device(user1, deviceClient);
    assertFalse(token.isEmpty());
    return QuarkusTransaction.requiringNew()
        .call(() ->
            sessions.listAll().stream()
                .filter(s -> deviceClient.equals(s.getDeviceClient()))
                .findFirst()
                .orElseThrow());
  }

  private boolean isRevoked(AuthSession s) {
    return QuarkusTransaction.requiringNew().call(() -> sessions.findById(s.getId()).isRevoked());
  }
}

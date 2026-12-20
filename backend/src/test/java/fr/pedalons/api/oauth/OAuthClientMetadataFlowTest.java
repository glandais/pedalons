package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.infrastructure.oauth.ClientMetadataHttpClient;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.service.oauth.ClientMetadataDocuments;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.InjectMock;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** A client_id that is the URL of its metadata document (docs/LEDGER_*.md API-306). */
@QuarkusTest
class OAuthClientMetadataFlowTest extends AbstractResourceTest {

  private static final String CLIENT = "https://client.example.org/oauth/client.json";
  private static final String CB = "https://client.example.org/cb";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  @InjectMock ClientMetadataHttpClient http;
  @Inject ClientMetadataDocuments documents;
  @Inject AuthSessionRepository sessions;
  @Inject OAuthAuthorizationCodeRepository codes;
  @Inject OAuthConsentRepository consents;

  private final Map<String, String> bodies = new HashMap<>();
  private fr.pedalons.domain.user.User platformAdmin;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    platformAdmin = dataService.createPlatformAdminUser("admin@example.com", "Platform Admin");
    documents.clear();
    documents.setEnabledForTest(null);
    bodies.clear();
    try {
      when(http.fetch(any()))
          .thenAnswer(inv -> {
            String body = bodies.get(((URI) inv.getArgument(0)).toString());
            if (body == null) {
              throw new IOException("not found");
            }
            return body;
          });
    } catch (Exception e) {
      throw new IllegalStateException(e);
    }
    publish(CLIENT, "\"client_name\":\"Assistant du club\"", CB);
  }

  @AfterEach
  void restore() {
    documents.setEnabledForTest(null);
    documents.setBlockedHostsForTest(null);
    documents.clear();
  }

  private void publish(String id, String extra, String... redirects) {
    String uris = String.join("\",\"", redirects);
    bodies.put(
        id,
        "{\"client_id\":\""
            + id
            + "\",\"redirect_uris\":[\""
            + uris
            + "\"]"
            + (extra.isEmpty() ? "" : "," + extra)
            + "}");
    documents.clear();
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

  private ValidatableResponse approveRaw(
      String clientId, String redirect, String scope, boolean remembered) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", clientId);
    body.put("redirectUri", redirect);
    body.put("codeChallenge", challengeOf(VERIFIER));
    body.put("codeChallengeMethod", "S256");
    body.put("confirmed", true);
    body.put("scope", scope);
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

  private String approve(String clientId, String redirect, String scope) {
    String location =
        approveRaw(clientId, redirect, scope, false).statusCode(200).extract().path("redirectUri");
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

  private ValidatableResponse exchange(String clientId, String redirect, String code) {
    return token(
        Map.of(
            "grant_type", "authorization_code",
            "code", code,
            "client_id", clientId,
            "redirect_uri", redirect,
            "code_verifier", VERIFIER));
  }

  private ValidatableResponse refresh(String refreshToken, String clientId) {
    return token(
        Map.of(
            "grant_type", "refresh_token", "refresh_token", refreshToken, "client_id", clientId));
  }

  private static JsonPath payload(String jwt) {
    return JsonPath.from(
        new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[1]), StandardCharsets.UTF_8));
  }

  private void noFetchSince() throws Exception {
    verify(http, never()).fetch(any());
  }

  // --- Reading the request ---

  @Test
  void describe_showsTheDocumentClient_andAsksEveryTime() {
    describe(CLIENT, CB, "read")
        .statusCode(200)
        .body("applicationName", equalTo("Assistant du club"))
        .body("clientId", equalTo(CLIENT))
        .body("clientKind", equalTo("METADATA_DOCUMENT"))
        .body("clientHost", equalTo("client.example.org"))
        .body("redirectHost", equalTo("client.example.org"))
        .body("redirectKind", equalTo("HTTPS"))
        .body("decision", equalTo("ASK"))
        .body("remembersConsent", equalTo(false));
    exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200);
    describe(CLIENT, CB, "read").statusCode(200).body("decision", equalTo("ASK"));
  }

  @Test
  void describe_theHostsMayDiffer() {
    publish(CLIENT, "", "https://elsewhere.example.net/cb");
    describe(CLIENT, "https://elsewhere.example.net/cb", "read")
        .statusCode(200)
        .body("clientHost", equalTo("client.example.org"))
        .body("redirectHost", equalTo("elsewhere.example.net"));
  }

  @Test
  void describe_localhostInTheDocument_isALoopbackAddress() {
    publish(CLIENT, "", "http://localhost/cb");
    describe(CLIENT, "http://localhost:4711/cb", "read")
        .statusCode(200)
        .body("redirectKind", equalTo("LOOPBACK"))
        .body("redirectHost", equalTo("localhost"))
        .body("decision", equalTo("ASK"));
  }

  @Test
  void describe_aReturnAddressOutsideTheDocument_isRefused() {
    describe(CLIENT, "https://client.example.org/other", "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
  }

  @Test
  void describe_anAnonymousRequest_isRefusedAndReadsNothing() throws Exception {
    given()
        .queryParam("response_type", "code")
        .queryParam("client_id", CLIENT)
        .queryParam("redirect_uri", CB)
        .queryParam("code_challenge", challengeOf(VERIFIER))
        .queryParam("code_challenge_method", "S256")
        .queryParam("scope", "read")
        .queryParam("prompt", "none")
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(401);
    noFetchSince();
  }

  @Test
  void describe_aMalformedRequest_readsNothing() throws Exception {
    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .queryParam("response_type", "code")
        .queryParam("client_id", CLIENT)
        .queryParam("redirect_uri", CB)
        .queryParam("code_challenge", "short")
        .queryParam("code_challenge_method", "S256")
        .queryParam("scope", "read")
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(400)
        .body("code", equalTo("BAD_REQUEST"));
    describe(CLIENT, CB, null).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
    describe(CLIENT, CB, "bogus").statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
    noFetchSince();
  }

  @Test
  void describe_whenTheFeatureIsOff_theClientIsUnknown() throws Exception {
    documents.setEnabledForTest(false);
    describe(CLIENT, CB, "read").statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    noFetchSince();
  }

  @Test
  void describe_anUnreadableOrInvalidDocument_isOneAnswer() {
    bodies.clear();
    describe(CLIENT, CB, "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_METADATA_INVALID"));
    describe("https://pedalons.fr/client.json", CB, "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_METADATA_INVALID"));
    describe("https://client.example.org/", CB, "read")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_METADATA_INVALID"));
  }

  // --- Approving ---

  @Test
  void approve_remembersNothing() {
    approve(CLIENT, CB, "read");
    assertEquals(0L, QuarkusTransaction.requiringNew().call(() -> consents.count()));
    approveRaw(CLIENT, CB, "read", true)
        .statusCode(400)
        .body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
  }

  @Test
  void approve_afterTheDocumentChanged_isRefused() {
    describe(CLIENT, CB, "read").statusCode(200);
    publish(CLIENT, "", "https://client.example.org/new");
    approveRaw(CLIENT, CB, "read", false)
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
  }

  // --- Exchange, refresh, revocation: the document is never read ---

  @Test
  void exchangeAndRefresh_neverReadTheDocument() throws Exception {
    String code = approve(CLIENT, CB, "openid read");
    org.mockito.Mockito.clearInvocations(http);
    documents.clear();
    JsonPath tokens = exchange(CLIENT, CB, code).statusCode(200).extract().jsonPath();
    refresh(tokens.getString("refresh_token"), CLIENT).statusCode(200);
    noFetchSince();
    assertEquals(CLIENT, payload(tokens.getString("access_token")).getString("client_id"));
    assertEquals(CLIENT, payload(tokens.getString("id_token")).getString("aud"));
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(s -> ("oauth:" + CLIENT).equals(s.getDeviceClient()))
                    .findFirst()
                    .orElseThrow());
    assertEquals("Assistant du club", session.getClientName());
  }

  @Test
  void aDocumentWithoutNameOnALongHost_isApprovedAndNamedByItsHost() {
    String host = "mcp-client-metadata.integrations.some-company-name.example.com";
    assertTrue(host.length() > 60);
    String id = "https://" + host + "/client.json";
    String cb = "https://" + host + "/cb";
    publish(id, "", cb);
    String code = approve(id, cb, "read");
    exchange(id, cb, code).statusCode(200);
    AuthSession session =
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(s -> ("oauth:" + id).equals(s.getDeviceClient()))
                    .findFirst()
                    .orElseThrow());
    assertEquals(null, session.getClientName());
  }

  @Test
  void aClientIdOf255Characters_isPersistedAndRead() {
    String id =
        "https://client.example.org/" + "a".repeat(255 - "https://client.example.org/".length());
    assertEquals(255, id.length());
    publish(id, "", CB);
    JsonPath tokens =
        exchange(id, CB, approve(id, CB, "read")).statusCode(200).extract().jsonPath();
    assertEquals(id, payload(tokens.getString("access_token")).getString("client_id"));
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .anyMatch(s -> ("oauth:" + id).equals(s.getDeviceClient()))));
  }

  @Test
  void refresh_afterTheHostWasBlocked_isInvalidGrant() {
    JsonPath tokens =
        exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200).extract().jsonPath();
    documents.setBlockedHostsForTest(List.of("example.org"));
    refresh(tokens.getString("refresh_token"), CLIENT)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_ofAnotherClientsCode_isInvalidGrant() {
    String other = "https://other.example.org/meta.json";
    publish(other, "", "https://other.example.org/cb");
    String code = approve(CLIENT, CB, "read");
    exchange(other, "https://other.example.org/cb", code)
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
  }

  @Test
  void revoke_byTheApplication_endsTheAccess() {
    JsonPath tokens =
        exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200).extract().jsonPath();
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
                    .filter(x -> ("oauth:" + CLIENT).equals(x.getDeviceClient()))
                    .allMatch(AuthSession::isRevoked)));
  }

  // --- Lists ---

  @Test
  void authorizedApplications_nameTheClient_andRevokeByQuery() {
    exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200);
    approve(CLIENT, CB, "read");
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
        .body("[0].applicationName", equalTo("Assistant du club"))
        .body("[0].clientKind", equalTo("METADATA_DOCUMENT"))
        .body("[0].clientHost", equalTo("client.example.org"))
        .body("[0].remembered", equalTo(false));
    given()
        .auth()
        .oauth2(user)
        .when()
        .get("/api/users/me/devices")
        .then()
        .statusCode(200)
        .body("[0].applicationName", equalTo("Assistant du club"));
    // A path cannot carry a URL: no server error.
    int status =
        given()
            .auth()
            .oauth2(user)
            .when()
            .delete("/api/users/me/authorized-applications/" + CLIENT.replace("/", "%2F"))
            .then()
            .extract()
            .statusCode();
    assertTrue(status < 500, "status " + status);
    given()
        .auth()
        .oauth2(user)
        .queryParam("clientId", CLIENT)
        .when()
        .delete("/api/users/me/authorized-applications")
        .then()
        .statusCode(204);
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(x -> ("oauth:" + CLIENT).equals(x.getDeviceClient()))
                    .allMatch(AuthSession::isRevoked)));
    assertTrue(QuarkusTransaction.requiringNew().call(() -> codes.listAll()).isEmpty());
    given()
        .auth()
        .oauth2(user)
        .queryParam("clientId", CLIENT)
        .when()
        .delete("/api/users/me/authorized-applications")
        .then()
        .statusCode(404);
  }

  @Test
  void sweep_leavesTheSessionOfADocumentClient() {
    exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200);
    QuarkusTransaction.requiringNew().run(() -> sessions.revokeOrphanOAuthSessions());
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(x -> ("oauth:" + CLIENT).equals(x.getDeviceClient()))
                    .noneMatch(AuthSession::isRevoked)));
  }

  // --- Platform admin ---

  @Test
  void admin_listsAndCutsTheDocumentClient() {
    exchange(CLIENT, CB, approve(CLIENT, CB, "read")).statusCode(200);
    String domainId = TsidUtils.toString(domain.getId());
    given()
        .auth()
        .oauth2(testTokens.site(platformAdmin))
        .queryParam("domainId", domainId)
        .when()
        .get("/api/admin/oauth-clients/unregistered")
        .then()
        .statusCode(200)
        .body("items[0].clientId", equalTo(CLIENT))
        .body("items[0].name", equalTo("Assistant du club"))
        .body("items[0].clientKind", equalTo("METADATA_DOCUMENT"))
        .body("items[0].clientHost", equalTo("client.example.org"))
        .body("items[0].authorizedMembers", equalTo(1));
    given()
        .auth()
        .oauth2(testTokens.site(platformAdmin))
        .contentType(ContentType.JSON)
        .body(Map.of("domainId", domainId, "clientId", CLIENT))
        .when()
        .post("/api/admin/oauth-clients/unregistered/revoke")
        .then()
        .statusCode(204);
    assertTrue(
        QuarkusTransaction.requiringNew()
            .call(() ->
                sessions.listAll().stream()
                    .filter(x -> ("oauth:" + CLIENT).equals(x.getDeviceClient()))
                    .allMatch(AuthSession::isRevoked)));
  }
}

package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthAuthorizationCode;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.oauth.OAuthResources;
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
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The {@code resource} parameter (RFC 8707) and the two-valued audience of the access token
 * (docs/LEDGER_*.md API-305), over HTTP, from the authorization to the refresh.
 */
@QuarkusTest
class OAuthResourceIndicatorTest extends AbstractResourceTest {

  private static final String R = "https://mcp.test.example/mcp";
  private static final String OTHER = "https://other.test.example/mcp";
  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  @Inject OAuthResources resources;
  @Inject OAuthAuthorizationCodeRepository codes;
  @Inject AuthSessionRepository sessions;
  @Inject TestOAuthClients clients;

  private String clientId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    OAuthClient client = clients.declare(user1, "Mon appli", REDIRECT);
    clientId = client.getClientId();
    resources.setForTest(List.of(R, OTHER));
  }

  @AfterEach
  void restore() {
    resources.setForTest(List.of(R));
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

  private ValidatableResponse describe(String clientId, String... resourceParams) {
    var request =
        given()
            .auth()
            .oauth2(getAccessToken(USER1))
            .queryParam("response_type", "code")
            .queryParam("client_id", clientId)
            .queryParam("redirect_uri", REDIRECT)
            .queryParam("code_challenge", challengeOf(VERIFIER))
            .queryParam("code_challenge_method", "S256")
            .queryParam("scope", "read");
    for (String r : resourceParams) {
      request = request.queryParam("resource", r);
    }
    return request.when().get("/api/oauth/authorize").then();
  }

  private ValidatableResponse approveRaw(String resource) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", clientId);
    body.put("redirectUri", REDIRECT);
    body.put("codeChallenge", challengeOf(VERIFIER));
    body.put("codeChallengeMethod", "S256");
    body.put("confirmed", true);
    body.put("scope", "read");
    if (resource != null) {
      body.put("resource", resource);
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

  private String approve(String resource) {
    String location = approveRaw(resource).statusCode(200).extract().path("redirectUri");
    for (String pair : location.substring(REDIRECT.length() + 1).split("&")) {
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

  private ValidatableResponse exchange(String code, String resource) {
    Map<String, String> form = new HashMap<>();
    form.put("grant_type", "authorization_code");
    form.put("code", code);
    form.put("client_id", clientId);
    form.put("redirect_uri", REDIRECT);
    form.put("code_verifier", VERIFIER);
    if (resource != null) {
      form.put("resource", resource);
    }
    return token(form);
  }

  private ValidatableResponse refresh(String refreshToken, String resource) {
    Map<String, String> form = new HashMap<>();
    form.put("grant_type", "refresh_token");
    form.put("refresh_token", refreshToken);
    form.put("client_id", clientId);
    if (resource != null) {
      form.put("resource", resource);
    }
    return token(form);
  }

  /** The {@code aud} claim of a JWT, as the JSON node it is on the wire. */
  private static Object audOf(String jwt) {
    byte[] payload = Base64.getUrlDecoder().decode(jwt.split("\\.")[1]);
    return JsonPath.from(new String(payload, StandardCharsets.UTF_8)).get("aud");
  }

  private String api() {
    return Issuers.apiAudience(Issuers.of(domain));
  }

  // --- Authorization ---

  @Test
  void authorize_aKnownResourceIsAccepted() {
    describe(clientId, R).statusCode(200);
  }

  @Test
  void authorize_anUnknownResourceIsRefusedInPlace() {
    describe(clientId, "https://evil.example/mcp")
        .statusCode(400)
        .body("code", equalTo("OAUTH_TARGET_INVALID"));
  }

  @Test
  void authorize_twoResourcesAreRefused() {
    describe(clientId, R, OTHER).statusCode(400).body("code", equalTo("OAUTH_TARGET_INVALID"));
  }

  @Test
  void authorize_aRelativeResourceOrOneWithAFragmentIsRefused() {
    describe(clientId, "/mcp").statusCode(400).body("code", equalTo("OAUTH_TARGET_INVALID"));
    describe(clientId, R + "#x").statusCode(400).body("code", equalTo("OAUTH_TARGET_INVALID"));
  }

  @Test
  void authorize_withTheFeatureOffAnyResourceIsRefused() {
    resources.setForTest(List.of());
    describe(clientId, R).statusCode(400).body("code", equalTo("OAUTH_TARGET_INVALID"));
    // Without a resource, nothing changes.
    describe(clientId).statusCode(200);
  }

  @Test
  void authorize_anUnknownClientStaysUnknownWhateverTheResource() {
    describe("pdl_00000000000000000000000000000000", "https://evil.example/mcp")
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
  }

  @Test
  void approve_theCodeKeepsTheResource() {
    approve(R);
    List<OAuthAuthorizationCode> all =
        QuarkusTransaction.requiringNew().call(() -> codes.listAll());
    assertEquals(1, all.size());
    assertEquals(R, all.get(0).getResource());

    approveRaw("https://evil.example/mcp")
        .statusCode(400)
        .body("code", equalTo("OAUTH_TARGET_INVALID"));
  }

  // --- Exchange and refresh ---

  @Test
  void exchange_withoutResource_audNamesTheApiAndTheResource() throws Exception {
    JsonPath tokens = exchange(approve(R), null).statusCode(200).extract().jsonPath();
    assertEquals(List.of(api(), R), audOf(tokens.getString("access_token")));
  }

  @Test
  void exchange_withTheResourceOfTheCodeWorks() {
    exchange(approve(R), R).statusCode(200);
  }

  @Test
  void exchange_anotherKnownResource_isInvalidTarget_andTheCodeIsBurnt() {
    String code = approve(R);
    exchange(code, OTHER).statusCode(400).body("error", equalTo("invalid_target"));
    exchange(code, R).statusCode(400).body("error", equalTo("invalid_grant"));
  }

  @Test
  void exchange_aResourceThatTheAuthorizationDidNotHave_isInvalidTarget() {
    exchange(approve(null), R).statusCode(400).body("error", equalTo("invalid_target"));
  }

  @Test
  void token_anUnknownResourceIsInvalidTargetBeforeAnythingIsRead() {
    exchange("no-such-code", "https://evil.example/mcp")
        .statusCode(400)
        .body("error", equalTo("invalid_target"));
    refresh("no-such-token", "https://evil.example/mcp")
        .statusCode(400)
        .body("error", equalTo("invalid_target"));
  }

  @Test
  void refresh_keepsTheTwoAudiences() throws Exception {
    JsonPath tokens = exchange(approve(R), null).statusCode(200).extract().jsonPath();
    JsonPath renewed =
        refresh(tokens.getString("refresh_token"), R).statusCode(200).extract().jsonPath();
    assertEquals(List.of(api(), R), audOf(renewed.getString("access_token")));
    refresh(renewed.getString("refresh_token"), null).statusCode(200);
  }

  @Test
  void refresh_anotherResource_isInvalidTarget_andTheTokenStillWorks() {
    JsonPath tokens = exchange(approve(R), null).statusCode(200).extract().jsonPath();
    String refreshToken = tokens.getString("refresh_token");
    refresh(refreshToken, OTHER).statusCode(400).body("error", equalTo("invalid_target"));
    refresh(refreshToken, null).statusCode(200);
  }

  @Test
  void refresh_aResourceWithdrawnFromTheSettingIsInvalidTarget() {
    JsonPath tokens = exchange(approve(R), null).statusCode(200).extract().jsonPath();
    String refreshToken = tokens.getString("refresh_token");
    resources.setForTest(List.of(OTHER));
    refresh(refreshToken, null).statusCode(400).body("error", equalTo("invalid_target"));
    resources.setForTest(List.of(R, OTHER));
    refresh(refreshToken, null).statusCode(200);
  }

  @Test
  void withoutAResource_audIsAString() throws Exception {
    JsonPath tokens = exchange(approve(null), null).statusCode(200).extract().jsonPath();
    assertEquals(api(), audOf(tokens.getString("access_token")));
    JsonPath renewed =
        refresh(tokens.getString("refresh_token"), null).statusCode(200).extract().jsonPath();
    assertEquals(api(), audOf(renewed.getString("access_token")));
  }

  @Test
  void theTwoValuedTokenOpensTheApi() {
    JsonPath tokens = exchange(approve(R), null).statusCode(200).extract().jsonPath();
    given()
        .auth()
        .oauth2(tokens.getString("access_token"))
        .when()
        .get("/api/users/me/profile-summary")
        .then()
        .statusCode(200);
  }

  @Test
  void aSessionThatIsNotAnApplication_keepsItsAudience_evenWithTheColumnFilled() throws Exception {
    for (String deviceClient : new String[] {null, "karoo"}) {
      assertAudienceIgnoresTheColumn(deviceClient);
    }
  }

  private void assertAudienceIgnoresTheColumn(String deviceClient) throws Exception {
    AuthSession session = testTokens.newSession(user1, deviceClient);
    QuarkusTransaction.requiringNew()
        .run(() -> sessions.update("resource = ?1 where id = ?2", R, session.getId()));
    String jwt = testTokens.forSession(user1, session);
    assertEquals(api(), audOf(jwt));
  }
}

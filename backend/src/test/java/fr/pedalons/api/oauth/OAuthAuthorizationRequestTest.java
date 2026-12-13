package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.domain.user.User;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Reading an authorization request before the consent screens show it (docs/LEDGER_*.md API-201,
 * {@code GET /api/oauth/authorize}): what is shown, where a refusal goes, what is refused in place,
 * and that the answer never names the application's owner.
 */
@QuarkusTest
class OAuthAuthorizationRequestTest extends AbstractResourceTest {

  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String LOOPBACK = "http://127.0.0.1/callback";
  private static final String PRIVATE = "com.example.app:/oauth";
  private static final String CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

  @Inject TestOAuthClients clients;

  private OAuthClient client;
  private String clientId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    // Declared by user2: the reader, user1, is another member.
    client = clients.declare(user2, "Carnet", REDIRECT, LOOPBACK, PRIVATE, REDIRECT + "?a=1");
    clientId = client.getClientId();
  }

  private Map<String, String> params(String redirectUri) {
    Map<String, String> q = new LinkedHashMap<>();
    q.put("response_type", "code");
    q.put("client_id", clientId);
    q.put("redirect_uri", redirectUri);
    q.put("code_challenge", CHALLENGE);
    q.put("code_challenge_method", "S256");
    return q;
  }

  private ValidatableResponse read(String user, Map<String, String> query) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .queryParams(new HashMap<>(query))
        .when()
        .get("/api/oauth/authorize")
        .then();
  }

  private static String enc(String value) {
    return URLEncoder.encode(value, StandardCharsets.UTF_8);
  }

  @Test
  void aValidRequest_givesWhatToShow_andNeverTheOwner() {
    Map<String, String> q = params(REDIRECT);
    q.put("state", "xyz 1&2");
    q.put("scope", "openid profile");

    ValidatableResponse response =
        read(USER1, q)
            .statusCode(200)
            .header("Cache-Control", containsString("no-store"))
            .body("clientId", equalTo(clientId))
            .body("applicationName", equalTo("Carnet"))
            .body("redirectUri", equalTo(REDIRECT))
            .body("redirectKind", equalTo("HTTPS"))
            .body("scopes", contains("openid", "profile"))
            .body(
                "denyRedirectUri",
                equalTo(
                    REDIRECT
                        + "?error=access_denied&state="
                        + enc("xyz 1&2")
                        + "&iss="
                        + enc("http://localhost:5173")));

    // Exactly these keys: no owner, no e-mail, no user id.
    Set<String> keys = response.extract().jsonPath().<String, Object>getMap("$").keySet();
    assertEquals(
        Set.of(
            "clientId",
            "applicationName",
            "redirectUri",
            "redirectKind",
            "scopes",
            "denyRedirectUri"),
        keys);
  }

  @Test
  void theThreeKinds_andAnExistingQueryInTheDenyUrl() {
    read(USER1, params(LOOPBACK)).statusCode(200).body("redirectKind", equalTo("LOOPBACK"));
    read(USER1, params(PRIVATE)).statusCode(200).body("redirectKind", equalTo("PRIVATE_SCHEME"));
    read(USER1, params(REDIRECT + "?a=1"))
        .statusCode(200)
        .body("redirectKind", equalTo("HTTPS"))
        .body("denyRedirectUri", startsWith(REDIRECT + "?a=1&error=access_denied"))
        // No state sent: none in the refusal.
        .body("denyRedirectUri", not(containsString("state=")))
        .body("denyRedirectUri", containsString("&iss="));
  }

  @Test
  void aLoopbackAddressTakesAnyPort_andTheAnswerKeepsIt() {
    read(USER1, params("http://127.0.0.1:49152/callback"))
        .statusCode(200)
        .body("redirectUri", equalTo("http://127.0.0.1:49152/callback"))
        .body("denyRedirectUri", startsWith("http://127.0.0.1:49152/callback?error=access_denied"));
    read(USER1, params("http://127.0.0.1:49152/other"))
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
    read(USER1, params("http://[::1]:49152/callback"))
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
    read(USER1, params("http://127.0.0.1:0/callback"))
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
  }

  @Test
  void scopes_onlyTheOnesTheServerKnows() {
    Map<String, String> q = params(REDIRECT);
    q.put("scope", "read");
    read(USER1, q).statusCode(200).body("scopes", empty());
    q.put("scope", "email unknown openid");
    read(USER1, q).statusCode(200).body("scopes", contains("openid", "email"));
    q.remove("scope");
    read(USER1, q).statusCode(200).body("scopes", empty());
  }

  @Test
  void aResponseModeOfQueryIsAccepted_anyOtherIsRefusedInPlace() {
    Map<String, String> q = params(REDIRECT);
    q.put("response_mode", "query");
    read(USER1, q).statusCode(200);
    q.put("response_mode", "fragment");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));
  }

  @Test
  void anUnknownClient_isRefusedInPlace() {
    Map<String, String> q = params(REDIRECT);
    q.put("client_id", "pdl_00000000000000000000000000000000");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    q.put("client_id", "pedalons");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
  }

  @Test
  void aClientOfAnotherDomain_isUnknown() {
    Domain other =
        dataService.createDomain("other.example.com", "Other", "https://other.example.com");
    User otherUser = dataService.createUser(other, "elsewhere@example.com", "Elsewhere");

    given()
        .header("X-Forwarded-Host", "other.example.com")
        .auth()
        .oauth2(testTokens.site(otherUser))
        .queryParams(new HashMap<>(params(REDIRECT)))
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(400)
        .body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
  }

  @Test
  void aRedirectUriThatIsNotRegistered_isRefusedInPlace() {
    for (String unregistered :
        List.of(
            "https://evil.example/callback",
            REDIRECT + "/",
            "HTTPS://app.example.org/callback",
            "com.example.app://oauth")) {
      read(USER1, params(unregistered))
          .statusCode(400)
          .body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
    }
  }

  @Test
  void aMalformedRequest_isRefusedInPlace() {
    Map<String, String> q = params(REDIRECT);
    q.put("response_type", "token");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params(REDIRECT);
    q.put("code_challenge_method", "plain");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params(REDIRECT);
    q.put("code_challenge", CHALLENGE.substring(1));
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params(REDIRECT);
    q.remove("code_challenge");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params(REDIRECT);
    q.put("state", "x".repeat(501));
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params(REDIRECT);
    q.put("nonce", "a‮b");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));

    q = params("javascript:alert(1)");
    read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));
  }

  @Test
  void anUnknownClientWithAWrongChallenge_isAnUnknownClient() {
    Map<String, String> q = params(REDIRECT);
    q.put("client_id", "pdl_00000000000000000000000000000000");
    q.put("code_challenge_method", "plain");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
  }

  @Test
  void needsAMemberSession() {
    given()
        .queryParams(new HashMap<>(params(REDIRECT)))
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(401);

    String applicationToken = testTokens.device(user1, "oauth:" + clientId);
    given()
        .auth()
        .oauth2(applicationToken)
        .queryParams(new HashMap<>(params(REDIRECT)))
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(403);
  }
}

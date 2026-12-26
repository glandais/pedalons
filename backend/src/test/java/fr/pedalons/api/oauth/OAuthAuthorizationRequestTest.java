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
    q.put("scope", "openid");
    return q;
  }

  /** The query without any session: for {@code prompt=none} and the refusals. */
  private ValidatableResponse readAnonymously(Map<String, String> query) {
    return given().queryParams(new HashMap<>(query)).when().get("/api/oauth/authorize").then();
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
            .body("scopes", contains("OPENID", "PROFILE"))
            .body("newScopes", contains("OPENID", "PROFILE"))
            .body("decision", equalTo("ASK"))
            .body(
                "denyRedirectUri",
                equalTo(
                    REDIRECT
                        + "?error=access_denied&state="
                        + enc("xyz 1&2")
                        + "&iss="
                        + enc("http://localhost:5173")));

    // Exactly these keys (errorRedirectUri is null here and may be left out): no owner, no e-mail,
    // no user id.
    Set<String> keys =
        new java.util.HashSet<>(response.extract().jsonPath().<String, Object>getMap("$").keySet());
    keys.remove("errorRedirectUri");
    assertEquals(
        Set.of(
            "clientKind",
            "redirectHost",
            "remembersConsent",
            "clientId",
            "applicationName",
            "redirectUri",
            "redirectKind",
            "scopes",
            "denyRedirectUri",
            "newScopes",
            "decision"),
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
  void scope_isRequired_caseSensitive_andClosedUnderTheLadder() {
    Map<String, String> q = params(REDIRECT);
    q.put("scope", "content");
    read(USER1, q)
        .statusCode(200)
        .body("scopes", contains("READ", "PARTICIPATE", "CONTENT"))
        .body("newScopes", contains("READ", "PARTICIPATE", "CONTENT"));
    q.put("scope", "team_admin openid openid");
    read(USER1, q)
        .statusCode(200)
        .body("scopes", contains("OPENID", "READ", "PARTICIPATE", "CONTENT", "TEAM_ADMIN"));
    // The identity scopes are not on the ladder.
    q.put("scope", "email");
    read(USER1, q).statusCode(200).body("scopes", contains("EMAIL"));

    for (String invalid : List.of("READ", "Read", "read,content", "openid unknown", "", " ")) {
      q.put("scope", invalid);
      read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
    }
    q.remove("scope");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
  }

  @Test
  void anUnknownClientWithAWrongScope_isAnUnknownClient() {
    Map<String, String> q = params(REDIRECT);
    q.put("client_id", "pdl_00000000000000000000000000000000");
    q.put("scope", "nope");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));
    // An unregistered address too, before the scope.
    q = params("https://evil.example/cb");
    q.put("scope", "nope");
    read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
  }

  /** prompt=login and max_age are served: see {@link OAuthReauthenticationTest}. */
  @Test
  void promptsThatAreNotServed_andAMalformedMaxAge_areRefusedInPlace() {
    for (String prompt : List.of("select_account", "create", "login create", "x", "LOGIN")) {
      Map<String, String> q = params(REDIRECT);
      q.put("prompt", prompt);
      read(USER1, q).statusCode(400).body("code", equalTo("OAUTH_REQUEST_UNSUPPORTED"));
    }
    for (String maxAge : List.of(" ", "-1", "+1", "1.5", "1e3", "60 ", "abc", "12345678901")) {
      Map<String, String> q = params(REDIRECT);
      q.put("max_age", maxAge);
      read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));
    }
  }

  @Test
  void promptNoneWithAnotherValue_isMalformed() {
    Map<String, String> q = params(REDIRECT);
    for (String prompt : List.of("none consent", "none login", "login none")) {
      q.put("prompt", prompt);
      read(USER1, q).statusCode(400).body("code", equalTo("BAD_REQUEST"));
    }
  }

  @Test
  void promptConsent_alwaysAsks() {
    Map<String, String> q = params(REDIRECT);
    q.put("prompt", "consent");
    read(USER1, q).statusCode(200).body("decision", equalTo("ASK"));
  }

  @Test
  void promptNone_withoutASession_offersAReturnAndNeverRedirects() {
    Map<String, String> q = params(REDIRECT);
    q.put("prompt", "none");
    q.put("state", "st");

    readAnonymously(q)
        .statusCode(200)
        .body("decision", equalTo("OFFER_RETURN"))
        .body(
            "errorRedirectUri",
            equalTo(
                REDIRECT + "?error=login_required&state=st&iss=" + enc("http://localhost:5173")));
  }

  @Test
  void promptNone_withoutASession_stillValidatesTheClientAndTheAddress() {
    Map<String, String> q = params(REDIRECT);
    q.put("prompt", "none");
    q.put("client_id", "pdl_00000000000000000000000000000000");
    readAnonymously(q).statusCode(400).body("code", equalTo("OAUTH_CLIENT_UNKNOWN"));

    q = params("https://evil.example/cb");
    q.put("prompt", "none");
    readAnonymously(q).statusCode(400).body("code", equalTo("OAUTH_REDIRECT_URI_NOT_REGISTERED"));
  }

  @Test
  void promptNone_withASessionAndNoConsent_offersAReturnWithConsentRequired() {
    Map<String, String> q = params(REDIRECT);
    q.put("prompt", "none");
    read(USER1, q)
        .statusCode(200)
        .body("decision", equalTo("OFFER_RETURN"))
        .body("errorRedirectUri", containsString("error=consent_required"));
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
  void needsAMemberSession_unlessPromptNone() {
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
        .statusCode(403)
        .body("code", equalTo("FORBIDDEN"));
    Map<String, String> none = params(REDIRECT);
    none.put("prompt", "none");
    given()
        .auth()
        .oauth2(applicationToken)
        .queryParams(new HashMap<>(none))
        .when()
        .get("/api/oauth/authorize")
        .then()
        .statusCode(403);
  }
}

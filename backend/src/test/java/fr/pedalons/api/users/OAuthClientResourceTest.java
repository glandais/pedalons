package fr.pedalons.api.users;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.user.User;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthClientRepository;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The applications a member declares (docs/LEDGER_*.md API-201): creation with its generated
 * client_id and normalized addresses, the cap, the name and address rules, ownership, who may call,
 * and what deleting one does to the accesses it opened.
 */
@QuarkusTest
class OAuthClientResourceTest extends AbstractResourceTest {

  private static final String BASE = "/api/users/me/oauth-clients";
  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";

  @Inject TestOAuthClients clients;
  @Inject OAuthClientRepository oauthClientRepository;
  @Inject AuthSessionRepository authSessionRepository;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
  }

  private static Map<String, Object> body(String name, String... uris) {
    Map<String, Object> body = new HashMap<>();
    body.put("name", name);
    body.put("redirectUris", List.of(uris));
    return body;
  }

  private ValidatableResponse create(String user, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post(BASE)
        .then();
  }

  private ValidatableResponse list(String user) {
    return given().auth().oauth2(getAccessToken(user)).when().get(BASE).then();
  }

  private ValidatableResponse update(String user, String id, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(getAccessToken(user))
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .put(BASE + "/" + id)
        .then();
  }

  private ValidatableResponse delete(String user, String id) {
    return given().auth().oauth2(getAccessToken(user)).when().delete(BASE + "/" + id).then();
  }

  /** A live access of [member] through the application [clientId]. */
  private AuthSession access(User member, String clientId) {
    return testTokens.newSession(member, AuthSession.OAUTH_CLIENT_PREFIX + clientId);
  }

  // --- Create, list ---

  @Test
  void create_generatesTheClientId_andNormalizesTheAddresses() {
    create(USER1, body("Carnet", "HTTPS://App.Example.org:443/cb", "http://127.0.0.1:8080/cb"))
        .statusCode(201)
        .body("clientId", matchesPattern("^pdl_[0-9a-f]{32}$"))
        .body("id", notNullValue())
        .body("name", equalTo("Carnet"))
        .body("redirectUris", contains("https://app.example.org/cb", "http://127.0.0.1/cb"))
        .body("authorizedMembers", equalTo(0))
        .body("createdAt", notNullValue());
  }

  @Test
  void list_newestFirst_withTheLimits_andTheDiscoveryAddress() {
    clients.declare(user1, "Premier", REDIRECT);
    clients.declare(user1, "Second", REDIRECT);
    clients.declare(user2, "Chez un autre", REDIRECT);

    list(USER1)
        .statusCode(200)
        .body("items.name", contains("Second", "Premier"))
        .body("maxClients", equalTo(10))
        .body("maxRedirectUris", equalTo(5))
        .body("discoveryUrl", endsWith("/.well-known/openid-configuration"));
  }

  @Test
  void list_authorizedMembers_countsDistinctPeopleWithALiveAccess() {
    OAuthClient client = clients.declare(user1, "Carnet", REDIRECT);
    access(user2, client.getClientId());
    access(user2, client.getClientId());
    access(user3, client.getClientId());
    AuthSession revoked = access(user4, client.getClientId());
    QuarkusTransaction.requiringNew()
        .run(() -> authSessionRepository.findById(revoked.getId()).setRevoked(true));
    AuthSession expired = access(user5, client.getClientId());
    QuarkusTransaction.requiringNew()
        .run(() ->
            authSessionRepository
                .findById(expired.getId())
                .setExpiresAt(Instant.now().minusSeconds(60)));

    list(USER1).statusCode(200).body("items[0].authorizedMembers", equalTo(2));
  }

  // --- Plafonds, règles ---

  @Test
  void create_theEleventhIsRefused() {
    for (int i = 0; i < 10; i++) {
      clients.declare(user1, "App " + i, REDIRECT);
    }

    create(USER1, body("Une de trop", REDIRECT))
        .statusCode(409)
        .body("code", equalTo("OAUTH_CLIENT_LIMIT_REACHED"));
    // Another account has its own ten.
    create(USER2, body("Autre", REDIRECT)).statusCode(201);
  }

  @Test
  void create_zeroOrSixAddresses_isAValidationError() {
    create(USER1, body("Carnet")).statusCode(400).body("code", equalTo("VALIDATION"));
    create(
            USER1,
            body(
                "Carnet",
                "https://a.example/1",
                "https://a.example/2",
                "https://a.example/3",
                "https://a.example/4",
                "https://a.example/5",
                "https://a.example/6"))
        .statusCode(400)
        .body("code", equalTo("VALIDATION"));
  }

  @Test
  void create_aRefusedAddress_isOAuthRedirectUriInvalid() {
    for (String uri :
        List.of(
            "http://localhost:3000/cb",
            "http://app.example.org/cb",
            "myapp:/cb",
            "fr.pedalons.app:/cb",
            "javascript:alert(1)",
            "https://app.example.org/cb#x",
            "https://pedalons.fr@evil.example/cb",
            "/callback")) {
      create(USER1, body("Carnet", uri))
          .statusCode(400)
          .body("code", equalTo("OAUTH_REDIRECT_URI_INVALID"));
    }
    // Two entries that are one after normalization.
    create(USER1, body("Carnet", "https://A.example/cb", "https://a.example/cb"))
        .statusCode(400)
        .body("code", equalTo("OAUTH_REDIRECT_URI_INVALID"));
  }

  @Test
  void create_aBadName_isRefused() {
    create(USER1, body("", REDIRECT)).statusCode(400).body("code", equalTo("VALIDATION"));
    create(USER1, body("x".repeat(61), REDIRECT))
        .statusCode(400)
        .body("code", equalTo("VALIDATION"));
    for (String name :
        List.of(
            "app‮gpj.exe",
            "Pédalons Sync",
            "PEDALONS",
            "P.e-d_a l.o,n.s",
            "Pеdalons officiel",
            "Club de {name}")) {
      create(USER1, body(name, REDIRECT))
          .statusCode(400)
          .body("code", equalTo("OAUTH_CLIENT_NAME_INVALID"));
    }
    create(USER1, body("Gros connard", REDIRECT))
        .statusCode(400)
        .body("code", equalTo("CONTENT_REJECTED"));
  }

  @Test
  void list_onAnAliasHost_pointsTheDiscoveryAddressAtTheParentDomain() {
    dataService.createDomainAlias("club.localhost", domain, team1, "Club", "http://club.localhost");

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .header("X-Forwarded-Host", "club.localhost")
        .when()
        .get(BASE)
        .then()
        .statusCode(200)
        .body(
            "discoveryUrl",
            equalTo(
                fr.pedalons.service.auth.Issuers.of(domain) + "/.well-known/openid-configuration"));
  }

  // --- Update, delete, ownership ---

  @Test
  void update_keepsTheClientId_changesTheNameAndTheAddresses() throws Exception {
    JsonPath created = create(USER1, body("Carnet", REDIRECT)).statusCode(201).extract().jsonPath();
    Thread.sleep(5);

    update(USER1, created.getString("id"), body("Carnet 2", "http://[::1]/cb"))
        .statusCode(200)
        .body("clientId", equalTo(created.getString("clientId")))
        .body("name", equalTo("Carnet 2"))
        .body("redirectUris", contains("http://[::1]/cb"));

    OAuthClient stored =
        QuarkusTransaction.requiringNew()
            .call(() -> oauthClientRepository.findById(TsidUtils.toLong(created.getString("id"))));
    assertTrue(stored.getUpdatedAt().isAfter(stored.getCreatedAt()));
  }

  @Test
  void someoneElsesApplication_isNotFound_andNotListed() {
    OAuthClient theirs = clients.declare(user2, "A eux", REDIRECT);
    String id = TsidUtils.toString(theirs.getId());

    update(USER1, id, body("Pris", REDIRECT)).statusCode(404);
    delete(USER1, id).statusCode(404);
    list(USER1).body("items", hasSize(0));
    assertEquals(
        1L,
        QuarkusTransaction.requiringNew()
            .call(() -> oauthClientRepository.count("id", theirs.getId())));
  }

  @Test
  void aMalformedId_isNotFound() {
    update(USER1, "not-a-tsid!", body("x", REDIRECT)).statusCode(404);
    delete(USER1, "not-a-tsid!").statusCode(404);
  }

  // --- Qui peut appeler ---

  @Test
  void anApplicationAndADeviceToken_areRefused_andAnonymousIsUnauthorized() {
    for (String client : new String[] {AuthSession.OAUTH_CLIENT_PREFIX + "pdl_x", "karoo"}) {
      String token = testTokens.device(user1, client);
      given().auth().oauth2(token).when().get(BASE).then().statusCode(403);
      given()
          .auth()
          .oauth2(token)
          .contentType(ContentType.JSON)
          .body(body("Carnet", REDIRECT))
          .when()
          .post(BASE)
          .then()
          .statusCode(403);
      given().auth().oauth2(token).when().delete(BASE + "/0abc").then().statusCode(403);
    }
    given().when().get(BASE).then().statusCode(401);
  }

  // --- Suppression : ce qu'elle coupe ---

  private static String challengeOf(String verifier) throws Exception {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString(
            MessageDigest.getInstance("SHA-256")
                .digest(verifier.getBytes(StandardCharsets.US_ASCII)));
  }

  private String approve(String user, String clientId) throws Exception {
    Map<String, Object> approval = new HashMap<>();
    approval.put("clientId", clientId);
    approval.put("redirectUri", REDIRECT);
    approval.put("codeChallenge", challengeOf(VERIFIER));
    approval.put("codeChallengeMethod", "S256");
    approval.put("confirmed", true);
    approval.put("scope", "openid profile email read participate content team_admin");
    String location =
        given()
            .auth()
            .oauth2(getAccessToken(user))
            .contentType(ContentType.JSON)
            .body(approval)
            .when()
            .post("/api/oauth/authorize")
            .then()
            .statusCode(200)
            .extract()
            .path("redirectUri");
    return location.substring(location.indexOf("code=") + 5).split("&")[0];
  }

  private ValidatableResponse token(Map<String, String> form) {
    return given()
        .contentType(ContentType.URLENC)
        .formParams(form)
        .when()
        .post("/api/oauth/token")
        .then();
  }

  private ValidatableResponse exchange(String code, String clientId) {
    return token(
        Map.of(
            "grant_type", "authorization_code",
            "code", code,
            "client_id", clientId,
            "redirect_uri", REDIRECT,
            "code_verifier", VERIFIER));
  }

  @Test
  void delete_endsTheAccessesAndTheCodesOfOtherMembers() throws Exception {
    OAuthClient client = clients.declare(user1, "Carnet", REDIRECT);
    String clientId = client.getClientId();
    JsonPath tokens =
        exchange(approve(USER2, clientId), clientId).statusCode(200).extract().jsonPath();
    String pendingCode = approve(USER3, clientId);
    given()
        .auth()
        .oauth2(tokens.getString("access_token"))
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(200);

    delete(USER1, TsidUtils.toString(client.getId())).statusCode(204);

    given()
        .auth()
        .oauth2(tokens.getString("access_token"))
        .when()
        .get("/api/users/me")
        .then()
        .statusCode(401);
    token(
            Map.of(
                "grant_type",
                "refresh_token",
                "refresh_token",
                tokens.getString("refresh_token"),
                "client_id",
                clientId))
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));
    exchange(pendingCode, clientId).statusCode(400).body("error", equalTo("invalid_grant"));
    list(USER1).body("items", hasSize(0));
    // A new application never takes the identifier back.
    JsonPath again = create(USER1, body("Carnet", REDIRECT)).extract().jsonPath();
    assertNotEquals(clientId, again.getString("clientId"));
  }

  @Test
  void aSessionIsListedUnderTheRegisteredName() {
    OAuthClient client = clients.declare(user1, "Carnet", REDIRECT);
    access(user2, client.getClientId());

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/users/me/devices")
        .then()
        .statusCode(200)
        .body("[0].applicationName", equalTo("Carnet"));
    update(USER1, TsidUtils.toString(client.getId()), body("Renommée", REDIRECT)).statusCode(200);
    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .get("/api/users/me/devices")
        .then()
        .body("[0].applicationName", equalTo("Renommée"));
  }
}

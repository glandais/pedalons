package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.domain.user.User;
import fr.pedalons.enums.OAuthScope;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.repository.auth.OAuthConsentRepository;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * The consent a member gives an application, remembered and used (docs/LEDGER_*.md API-270): when
 * the screen comes back, the approval without a screen and its guards, what ends a consent, and
 * what keeps it. The application is declared by {@code user2}; {@code user1} is the member who
 * consents.
 */
@QuarkusTest
class OAuthConsentTest extends AbstractResourceTest {

  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String LOOPBACK = "http://127.0.0.1/callback";
  private static final String PRIVATE = "com.example.app:/oauth";
  private static final String LOCAL_HTTPS = "https://localhost:8443/cb";
  private static final String LOCAL_IP = "https://127.0.0.1/cb";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";
  private static final String ALL_SCOPES =
      "openid profile email read participate content team_admin";

  @Inject TestOAuthClients clients;
  @Inject OAuthConsentRepository consentRepository;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

  private OAuthClient client;
  private String clientId;

  /** What a test reads of a consent row, outside any session. */
  private record Consent(
      Set<String> scopes, Instant createdAt, Instant updatedAt, Instant lastUsedAt) {}

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    client = clients.declare(user2, "Carnet", REDIRECT, LOOPBACK, PRIVATE, LOCAL_HTTPS, LOCAL_IP);
    clientId = client.getClientId();
  }

  // --- Helpers ---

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

  private ValidatableResponse describe(String token, String redirect, String scope, String prompt) {
    Map<String, String> q = new HashMap<>();
    q.put("response_type", "code");
    q.put("client_id", clientId);
    q.put("redirect_uri", redirect);
    q.put("code_challenge", challengeOf(VERIFIER));
    q.put("code_challenge_method", "S256");
    q.put("scope", scope);
    q.put("state", "st");
    if (prompt != null) {
      q.put("prompt", prompt);
    }
    return given().auth().oauth2(token).queryParams(q).when().get("/api/oauth/authorize").then();
  }

  private ValidatableResponse describe(String redirect, String scope, String prompt) {
    return describe(getAccessToken(USER1), redirect, scope, prompt);
  }

  private Map<String, Object> body(String redirect, String scope) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", clientId);
    body.put("redirectUri", redirect);
    body.put("codeChallenge", challengeOf(VERIFIER));
    body.put("codeChallengeMethod", "S256");
    body.put("state", "st");
    body.put("confirmed", true);
    if (scope != null) {
      body.put("scope", scope);
    }
    return body;
  }

  private ValidatableResponse post(String token, Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/oauth/authorize")
        .then();
  }

  /** The member presses « Autoriser ». */
  private ValidatableResponse approve(String redirect, String scope) {
    return post(getAccessToken(USER1), body(redirect, scope));
  }

  /** The site approves without a screen. */
  private ValidatableResponse issue(String redirect, String scope) {
    Map<String, Object> body = body(redirect, scope);
    body.put("remembered", true);
    return post(getAccessToken(USER1), body);
  }

  private Optional<Consent> consentOf(User user) {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            consentRepository
                .find(user.getId(), client.getId())
                .map(c ->
                    new Consent(
                        new HashSet<>(c.getScopes()),
                        c.getCreatedAt(),
                        c.getUpdatedAt(),
                        c.getLastUsedAt())));
  }

  private Optional<Consent> consent() {
    return consentOf(user1);
  }

  private long consentCount() {
    return QuarkusTransaction.requiringNew().call(() -> consentRepository.count());
  }

  private List<String> codeScopes() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            authorizationCodeRepository.listAll().stream()
                .map(c -> String.valueOf(c.getScope()))
                .toList());
  }

  private void sleepALittle() {
    try {
      Thread.sleep(20);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
    }
  }

  // --- Remembering ---

  @Test
  void approving_remembersTheClosedScopes_andASubsetLeavesUpdatedAtAlone() {
    approve(REDIRECT, "openid participate").statusCode(200);

    Consent first = consent().orElseThrow();
    assertEquals(Set.of("openid", "read", "participate"), first.scopes());

    sleepALittle();
    approve(REDIRECT, "read").statusCode(200);

    Consent second = consent().orElseThrow();
    assertEquals(first.scopes(), second.scopes());
    assertEquals(first.createdAt(), second.createdAt());
    assertEquals(first.updatedAt(), second.updatedAt());
    assertTrue(second.lastUsedAt().isAfter(first.lastUsedAt()));
  }

  @Test
  void approving_widensTheConsentToTheUnion() {
    approve(REDIRECT, "openid").statusCode(200);
    Consent first = consent().orElseThrow();

    sleepALittle();
    approve(REDIRECT, "email read").statusCode(200);

    Consent second = consent().orElseThrow();
    assertEquals(Set.of("openid", "email", "read"), second.scopes());
    assertTrue(second.updatedAt().isAfter(first.updatedAt()));
    assertEquals(1L, consentCount());
  }

  @Test
  void twoApprovalsAtOnce_leaveTheUnionOfBoth() throws Exception {
    String token = getAccessToken(USER1);
    ExecutorService pool = Executors.newFixedThreadPool(2);
    CountDownLatch go = new CountDownLatch(1);
    try {
      Future<Integer> a =
          pool.submit(() -> {
            go.await();
            return post(token, body(REDIRECT, "openid")).extract().statusCode();
          });
      Future<Integer> b =
          pool.submit(() -> {
            go.await();
            return post(token, body(REDIRECT, "profile")).extract().statusCode();
          });
      go.countDown();
      assertEquals(200, a.get(30, TimeUnit.SECONDS));
      assertEquals(200, b.get(30, TimeUnit.SECONDS));
    } finally {
      pool.shutdownNow();
    }

    assertEquals(Set.of("openid", "profile"), consent().orElseThrow().scopes());
    assertEquals(1L, consentCount());
  }

  // --- When the screen comes back ---

  @Test
  void aSecondIdenticalRequest_isIssuedWithoutAScreen() {
    describe(REDIRECT, "openid read", null)
        .statusCode(200)
        .body("decision", equalTo("ASK"))
        .body("newScopes", contains("OPENID", "READ"));
    approve(REDIRECT, "openid read").statusCode(200);

    describe(REDIRECT, "openid read", null)
        .statusCode(200)
        .body("decision", equalTo("ISSUE"))
        .body("newScopes", empty())
        .body("scopes", contains("OPENID", "READ"))
        .body("errorRedirectUri", nullValue());
    // A subset is covered too.
    describe(REDIRECT, "read", null).statusCode(200).body("decision", equalTo("ISSUE"));
  }

  @Test
  void aScopeMore_asksAgain_andNamesTheNewOnes() {
    approve(REDIRECT, "openid read").statusCode(200);

    describe(REDIRECT, "openid participate", null)
        .statusCode(200)
        .body("decision", equalTo("ASK"))
        .body("scopes", contains("OPENID", "READ", "PARTICIPATE"))
        .body("newScopes", contains("PARTICIPATE"));
  }

  @Test
  void promptConsent_asksEvenWithAConsent() {
    approve(REDIRECT, "openid").statusCode(200);

    describe(REDIRECT, "openid", "consent").statusCode(200).body("decision", equalTo("ASK"));
  }

  @Test
  void aLoopbackOrPrivateSchemeAddress_asksEveryTime_butTheConsentIsRecorded() {
    for (String redirect : List.of(LOOPBACK, PRIVATE)) {
      approve(redirect, "openid").statusCode(200);
      assertEquals(Set.of("openid"), consent().orElseThrow().scopes());

      describe(redirect, "openid", null)
          .statusCode(200)
          .body("decision", equalTo("ASK"))
          .body("newScopes", empty());
    }
  }

  /**
   * The local screen says « asked again every time »: what was accepted there never lets a code out
   * without a screen, not even for the https address of the same application.
   */
  @Test
  void aConsentGivenForALocalAddress_neverServesTheHttpsAddressWithoutAScreen() {
    for (String redirect : List.of(LOOPBACK, PRIVATE, LOCAL_HTTPS)) {
      approve(redirect, "openid read").statusCode(200);
    }

    describe(REDIRECT, "openid read", null)
        .statusCode(200)
        .body("decision", equalTo("ASK"))
        .body("newScopes", empty());
    describe(REDIRECT, "openid read", "none")
        .statusCode(200)
        .body("decision", equalTo("RETURN_ERROR"));
    issue(REDIRECT, "openid read").statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));

    // Accepted on the https screen, the same scopes are remembered; a scope accepted locally only
    // still is not.
    approve(REDIRECT, "openid").statusCode(200);
    describe(REDIRECT, "openid", null).statusCode(200).body("decision", equalTo("ISSUE"));
    issue(REDIRECT, "openid").statusCode(200);
    describe(REDIRECT, "openid read", null).statusCode(200).body("decision", equalTo("ASK"));
    issue(REDIRECT, "openid read").statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
  }

  @Test
  void anHttpsAddressToThisMachine_asksEveryTime() {
    for (String redirect : List.of(LOCAL_HTTPS, LOCAL_IP)) {
      approve(redirect, "openid").statusCode(200);

      describe(redirect, "openid", null)
          .statusCode(200)
          .body("redirectKind", equalTo("LOOPBACK"))
          .body("decision", equalTo("ASK"));
    }
  }

  // --- prompt=none ---

  @Test
  void promptNone_withACoveringConsent_isIssued_withTheErrorAsAFallback() {
    approve(REDIRECT, "openid read").statusCode(200);

    describe(REDIRECT, "openid", "none")
        .statusCode(200)
        .body("decision", equalTo("ISSUE"))
        .body("errorRedirectUri", containsString("error=consent_required"));
  }

  @Test
  void promptNone_withAConsentThatDoesNotCover_returnsTheErrorWithoutAClick() {
    approve(REDIRECT, "openid").statusCode(200);

    describe(REDIRECT, "openid content", "none")
        .statusCode(200)
        .body("decision", equalTo("RETURN_ERROR"))
        .body("errorRedirectUri", containsString("error=consent_required"))
        .body("errorRedirectUri", containsString("state=st"))
        .body("errorRedirectUri", containsString("iss="));
    // A loopback address with a consent: the error too, never an issue.
    approve(LOOPBACK, "openid").statusCode(200);
    describe(LOOPBACK, "openid", "none").statusCode(200).body("decision", equalTo("RETURN_ERROR"));
  }

  @Test
  void promptNone_withNoConsent_offersTheReturnButNeverGoesThere() {
    describe(REDIRECT, "openid", "none")
        .statusCode(200)
        .body("decision", equalTo("OFFER_RETURN"))
        .body("errorRedirectUri", containsString("error=consent_required"));
  }

  // --- Approving without a screen ---

  @Test
  void remembered_withACoveringConsent_issuesTheCode_andAdvancesLastUsed() {
    approve(REDIRECT, "openid read").statusCode(200);
    Consent before = consent().orElseThrow();
    sleepALittle();

    issue(REDIRECT, "openid").statusCode(200).body("redirectUri", containsString("code="));

    Consent after = consent().orElseThrow();
    assertTrue(after.lastUsedAt().isAfter(before.lastUsedAt()));
    assertEquals(before.scopes(), after.scopes());
    assertEquals(before.updatedAt(), after.updatedAt());
  }

  @Test
  void remembered_withoutAConsent_isRefused_andNothingIsMinted() {
    issue(REDIRECT, "openid").statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));

    assertEquals(
        0L, QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count()));
  }

  @Test
  void remembered_withAConsentThatDoesNotCover_isRefused() {
    approve(REDIRECT, "openid").statusCode(200);

    issue(REDIRECT, "openid read").statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
  }

  @Test
  void remembered_towardsAnAddressThatIsNotAPlainHttpsOne_isRefused() {
    for (String redirect : List.of(LOOPBACK, PRIVATE, LOCAL_HTTPS, LOCAL_IP)) {
      approve(redirect, "openid").statusCode(200);

      issue(redirect, "openid").statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
    }
  }

  @Test
  void remembered_withoutAScope_isRefused_evenWithAConsentForEveryScope() {
    approve(REDIRECT, ALL_SCOPES).statusCode(200);

    issue(REDIRECT, null).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));

    // Only the code of the approval above.
    assertEquals(List.of(ALL_SCOPES), codeScopes());
  }

  // --- A body whose scope is missing or invalid ---

  /** The apps 1.0.0 to 1.3.5 (138) sent none and got every scope (docs/LEDGER_*.md API-277). */
  @Test
  void aBodyWithoutScope_isRefused_andNeitherACodeNorAConsentIsWritten() {
    approve(REDIRECT, null).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));

    assertEquals(List.of(), codeScopes());
    assertEquals(0L, consentCount());
  }

  @Test
  void aBodyWithAScopeThatIsPresentButEmptyOrUnknown_isRefused() {
    for (String scope : List.of("", " ", "unknown", "READ", "openid unknown")) {
      approve(REDIRECT, scope).statusCode(400).body("code", equalTo("OAUTH_SCOPE_INVALID"));
    }
    assertEquals(0L, consentCount());
  }

  // --- What ends a consent ---

  private Map<String, Object> clientBody(String name, List<String> uris) {
    return Map.of("name", name, "redirectUris", uris);
  }

  private ValidatableResponse updateClient(Map<String, Object> body) {
    return given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .put("/api/users/me/oauth-clients/" + TsidUtils.toString(client.getId()))
        .then();
  }

  private List<String> registeredUris() {
    return QuarkusTransaction.requiringNew()
        .call(() -> List.copyOf(clientRepositoryFind().getRedirectUris()));
  }

  @Inject fr.pedalons.repository.auth.OAuthClientRepository clientRepository;

  private OAuthClient clientRepositoryFind() {
    return clientRepository.findById(client.getId());
  }

  @Test
  void renamingTheApplication_forgetsItsConsents_butKeepsItsLiveAccesses() {
    approve(REDIRECT, "openid").statusCode(200);
    String applicationToken = testTokens.forApplication(user1, clientId, Set.of(OAuthScope.OPENID));
    List<String> uris = registeredUris();

    updateClient(clientBody("Carnet 2", uris)).statusCode(200);

    assertTrue(consent().isEmpty());
    given()
        .auth()
        .oauth2(applicationToken)
        .when()
        .get("/api/oauth/userinfo")
        .then()
        .statusCode(200);
    describe(REDIRECT, "openid", null).statusCode(200).body("decision", equalTo("ASK"));
  }

  @Test
  void changingAReturnAddress_forgetsTheConsents() {
    approve(REDIRECT, "openid").statusCode(200);
    List<String> uris = new java.util.ArrayList<>(registeredUris());
    // Five addresses are the most a client declares: one is replaced, not added.
    uris.set(uris.size() - 1, "https://other.example.org/cb");

    updateClient(clientBody("Carnet", uris)).statusCode(200);

    assertTrue(consent().isEmpty());
  }

  @Test
  void savingTheSameNameAndAddresses_keepsTheConsents() {
    approve(REDIRECT, "openid").statusCode(200);

    updateClient(clientBody("Carnet", registeredUris())).statusCode(200);

    assertTrue(consent().isPresent());
    describe(REDIRECT, "openid", null).statusCode(200).body("decision", equalTo("ISSUE"));
  }

  @Test
  void deletingTheApplication_takesItsConsentsWithIt() {
    approve(REDIRECT, "openid").statusCode(200);

    given()
        .auth()
        .oauth2(getAccessToken(USER2))
        .when()
        .delete("/api/users/me/oauth-clients/" + TsidUtils.toString(client.getId()))
        .then()
        .statusCode(204);

    assertEquals(0L, consentCount());
  }

  @Test
  void disconnectingTheApplicationsSession_forgetsTheConsent() {
    approve(REDIRECT, "openid").statusCode(200);
    testTokens.forApplication(user1, clientId, Set.of(OAuthScope.OPENID));
    Long sessionId = liveApplicationSessionId();

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .when()
        .delete("/api/users/me/devices/" + TsidUtils.toString(sessionId))
        .then()
        .statusCode(204);

    assertTrue(consent().isEmpty());
  }

  private Long liveApplicationSessionId() {
    return QuarkusTransaction.requiringNew()
        .call(() ->
            authSessionRepository
                .find("deviceClient = ?1 and revoked = false", "oauth:" + clientId)
                .firstResult()
                .getId());
  }

  @Test
  void signingOutEverywhere_forgetsEveryConsent() {
    approve(REDIRECT, "openid").statusCode(200);
    OAuthClient other = clients.declare(user2, "Autre", "https://other.example.org/cb");
    QuarkusTransaction.requiringNew()
        .run(() ->
            consentRepository.recordUnion(
                user1.getId(), other.getId(), Set.of(OAuthScope.READ), true));
    assertEquals(2L, consentCount());

    given()
        .auth()
        .oauth2(getAccessToken(USER1))
        .contentType(io.restassured.http.ContentType.JSON)
        .when()
        .post("/api/auth/logout-all")
        .then()
        .statusCode(204);

    assertEquals(0L, consentCount());
  }

  @Test
  void theApplicationsOwnRevocation_keepsTheConsent() {
    approve(REDIRECT, "openid").statusCode(200);
    String code = null;
    Map<String, Object> approval = body(REDIRECT, "openid");
    String location = post(getAccessToken(USER1), approval).extract().path("redirectUri");
    for (String pair : location.substring(location.indexOf('?') + 1).split("&")) {
      String[] kv = pair.split("=", 2);
      if (kv[0].equals("code")) {
        code = URLDecoder.decode(kv[1], StandardCharsets.UTF_8);
      }
    }
    String refreshToken =
        given()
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
            .statusCode(200)
            .extract()
            .path("refresh_token");

    given()
        .contentType(ContentType.URLENC)
        .formParams(Map.of("token", refreshToken))
        .when()
        .post("/api/oauth/revoke")
        .then()
        .statusCode(200);

    assertTrue(consent().isPresent());
    describe(REDIRECT, "openid", null).statusCode(200).body("decision", equalTo("ISSUE"));
  }

  @Test
  void deletingTheAccount_erasesTheConsents() {
    User leaving = dataService.createUser(domain, "leaving@example.com", "Leaving");
    String token = testTokens.site(leaving);
    post(token, body(REDIRECT, "openid")).statusCode(200);
    assertTrue(consentOf(leaving).isPresent());

    given().auth().oauth2(token).when().delete("/api/users/me").then().statusCode(204);

    assertTrue(consentOf(leaving).isEmpty());
  }

  // --- The night sweep ---

  private void makeUnusedFor(Duration age) {
    QuarkusTransaction.requiringNew()
        .run(() ->
            consentRepository
                .getEntityManager()
                .createNativeQuery("update oauth_consents set last_used_at = :t")
                .setParameter("t", Instant.now().minus(age))
                .executeUpdate());
  }

  @Test
  void theSweep_forgetsAConsentUnusedForAYearWithNoLiveAccess() {
    approve(REDIRECT, "openid").statusCode(200);
    makeUnusedFor(Duration.ofDays(366));

    int deleted =
        QuarkusTransaction.requiringNew()
            .call(() -> consentRepository.deleteStale(Instant.now().minus(Duration.ofDays(365))));

    assertEquals(1, deleted);
    assertEquals(0L, consentCount());
  }

  @Test
  void theSweep_keepsAConsentWhoseApplicationStillHasALiveAccess_orWasUsedLately() {
    approve(REDIRECT, "openid").statusCode(200);
    makeUnusedFor(Duration.ofDays(366));
    testTokens.forApplication(user1, clientId, Set.of(OAuthScope.OPENID));

    assertEquals(
        0,
        (int)
            QuarkusTransaction.requiringNew()
                .call(() ->
                    consentRepository.deleteStale(Instant.now().minus(Duration.ofDays(365)))));
    assertEquals(1L, consentCount());

    // Revoke the access: now it goes.
    QuarkusTransaction.requiringNew()
        .run(() -> authSessionRepository.revokeUserOAuthClient(user1.getId(), "oauth:" + clientId));
    assertEquals(
        1,
        (int)
            QuarkusTransaction.requiringNew()
                .call(() ->
                    consentRepository.deleteStale(Instant.now().minus(Duration.ofDays(365)))));

    approve(REDIRECT, "openid").statusCode(200);
    makeUnusedFor(Duration.ofDays(10));
    assertEquals(
        0,
        (int)
            QuarkusTransaction.requiringNew()
                .call(() ->
                    consentRepository.deleteStale(Instant.now().minus(Duration.ofDays(365)))));
  }
}

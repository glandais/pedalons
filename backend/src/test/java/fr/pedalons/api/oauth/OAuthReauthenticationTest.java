package fr.pedalons.api.oauth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.api.AbstractResourceTest;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.platform.Domain;
import fr.pedalons.repository.auth.AuthSessionRepository;
import fr.pedalons.repository.auth.LiveSession;
import fr.pedalons.repository.auth.OAuthAuthorizationCodeRepository;
import fr.pedalons.service.oauth.OAuthReauthenticationTickets;
import fr.pedalons.util.TestOAuthClients;
import io.quarkus.elytron.security.common.BcryptUtil;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.path.json.JsonPath;
import io.restassured.response.ValidatableResponse;
import jakarta.inject.Inject;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Forced re-sign-in (docs/LEDGER_*.md API-275): {@code prompt=login}, {@code max_age}, the ticket
 * that proves a sign-in was made for the request, and the {@code auth_time} of the id_token.
 */
@QuarkusTest
class OAuthReauthenticationTest extends AbstractResourceTest {

  private static final String REDIRECT = "https://app.example.org/callback";
  private static final String VERIFIER = "a-verifier-of-at-least-forty-three-characters-0123456789";
  private static final String PASSWORD = "correct-horse-battery";
  private static final String REQUIRED = "OAUTH_REAUTHENTICATION_REQUIRED";
  private static final String STATE = "st-275";

  @Inject TestOAuthClients clients;
  @Inject OAuthReauthenticationTickets tickets;
  @Inject AuthSessionRepository authSessionRepository;
  @Inject OAuthAuthorizationCodeRepository authorizationCodeRepository;

  private String clientId;

  @Override
  @BeforeEach
  public void setUp() {
    super.setUp();
    clientId = clients.declare(user2, "Carnet", REDIRECT).getClientId();
  }

  // --- max_age ---

  @Test
  void aSessionTooOldForMaxAge_mustSignInAgain() {
    String token = signedInAgo(Duration.ofHours(1));

    read(token, with("max_age", "60")).statusCode(400).body("code", equalTo(REQUIRED));
    post(token, with("max_age", "60")).statusCode(400).body("code", equalTo(REQUIRED));
    assertEquals(0L, codes());
  }

  @Test
  void aSessionRecentEnoughForMaxAge_seesNothingMore() {
    String token = signedInAgo(Duration.ofSeconds(10));

    read(token, with("max_age", "3600")).statusCode(200).body("decision", equalTo("ASK"));
    post(token, with("max_age", "3600")).statusCode(200);
    assertEquals(1L, codes());
  }

  /** RFC 6749 §3.1: a parameter sent without a value is treated as omitted. */
  @Test
  void anEmptyMaxAge_isNoMaxAge_whenReadAndWhenApproved() {
    String token = signedInAgo(Duration.ofHours(1));

    read(token, with("max_age", "")).statusCode(200).body("decision", equalTo("ASK"));
    post(token, with("max_age", "")).statusCode(200);
  }

  // --- prompt=login and max_age=0: a sign-in made for the request ---

  @Test
  void promptLogin_refusesASessionOfAFewSeconds_withOrWithoutATicket() {
    String token = signedInAgo(Duration.ofSeconds(3));

    read(token, with("prompt", "login")).statusCode(400).body("code", equalTo(REQUIRED));
    read(token, with("max_age", "0")).statusCode(400).body("code", equalTo(REQUIRED));
    // A ticket taken now does not make an earlier sign-in one made for the request.
    Map<String, String> q = with("prompt", "login");
    q.put("reauthentication", ticketFor(q));
    read(token, q).statusCode(400).body("code", equalTo(REQUIRED));
    post(token, q).statusCode(400).body("code", equalTo(REQUIRED));
  }

  @Test
  void aSignInAfterTheTicket_letsTheRequestThrough_andMaxAgeZeroDoesNotLoop() {
    // The first approval is remembered, so the second request needs no screen after the sign-in.
    for (Map.Entry<Map<String, String>, String> expected :
        List.of(
            Map.entry(with("prompt", "login"), "ASK"), Map.entry(with("max_age", "0"), "ISSUE"))) {
      Map<String, String> q = expected.getKey();
      q.put("reauthentication", ticketFor(q));
      pause();
      String token = signedInAt(Instant.now());

      read(token, q).statusCode(200).body("decision", equalTo(expected.getValue()));
      post(token, q).statusCode(200);
    }
    assertEquals(2L, codes());
  }

  /** The sign-in must be strictly after the ticket, at the ticket's precision. */
  @Test
  void aSignInOfTheTicketsMillisecond_doesNotPass() {
    Instant requestedAt = Instant.now().truncatedTo(ChronoUnit.MILLIS).minusSeconds(60);
    Map<String, String> q = with("prompt", "login");
    q.put("reauthentication", tickets.issue(domain, requestOf(q), requestedAt));

    read(signedInAt(requestedAt.plusNanos(900_000)), q)
        .statusCode(400)
        .body("code", equalTo(REQUIRED));
    read(signedInAt(requestedAt.plusMillis(1)), q).statusCode(200);
  }

  @Test
  void aRealSignInRecordsItsTime_andSatisfiesPromptLogin() {
    dataService.setUserPasswordHash(user1, BcryptUtil.bcryptHash(PASSWORD.toCharArray()));
    Map<String, String> q = with("prompt", "login");
    q.put("reauthentication", ticketFor(q));
    pause();
    Instant before = Instant.now().minusSeconds(1);

    String token =
        given()
            .contentType(ContentType.JSON)
            .body(Map.of("email", EMAIL1, "password", PASSWORD))
            .when()
            .post("/api/auth/login")
            .then()
            .statusCode(200)
            .extract()
            .path("accessToken");

    List<AuthSession> sessions = sessionsOfUser1();
    assertEquals(1, sessions.size());
    assertNotNull(sessions.getFirst().getAuthTime());
    assertTrue(sessions.getFirst().getAuthTime().isAfter(before));
    read(token, q).statusCode(200);
  }

  @Test
  void loginConsent_asks_andARememberedConsentStillIssuesAfterSigningInAgain() {
    post(signedInAgo(Duration.ofHours(1)), params()).statusCode(200);

    Map<String, String> login = with("prompt", "login");
    login.put("reauthentication", ticketFor(login));
    Map<String, String> loginConsent = with("prompt", "login consent");
    loginConsent.put("reauthentication", ticketFor(loginConsent));
    pause();
    String token = signedInAt(Instant.now());

    read(token, login).statusCode(200).body("decision", equalTo("ISSUE"));
    post(token, login, true).statusCode(200);
    read(token, loginConsent).statusCode(200).body("decision", equalTo("ASK"));
    post(token, loginConsent, true).statusCode(400).body("code", equalTo("OAUTH_CONSENT_REQUIRED"));
  }

  @Test
  void consentLoginWithoutANewSignIn_isRefused() {
    read(signedInAgo(Duration.ofHours(1)), with("prompt", "consent login"))
        .statusCode(400)
        .body("code", equalTo(REQUIRED));
  }

  /** Everything else about the request is judged first: no password typed for nothing. */
  @Test
  void anImpossibleRequest_isRefusedBeforeTheSignIn() {
    Map<String, String> q = with("prompt", "login");
    q.put("scope", "nope");
    read(signedInAgo(Duration.ofHours(1)), q)
        .statusCode(400)
        .body("code", equalTo("OAUTH_SCOPE_INVALID"));
  }

  // --- The POST does the whole check again ---

  @Test
  void aDirectPostWithoutATicket_isRefused_rememberedOrNot() {
    String token = signedInAgo(Duration.ofHours(1));
    post(token, params()).statusCode(200);
    assertEquals(1L, codes());

    for (Map<String, String> q :
        List.of(with("prompt", "login"), with("max_age", "0"), with("max_age", "60"))) {
      post(token, q, false).statusCode(400).body("code", equalTo(REQUIRED));
      post(token, q, true).statusCode(400).body("code", equalTo(REQUIRED));
    }
    assertEquals(1L, codes());
    // The same body without them is what the consent covers: only the sign-in was refusing.
    post(token, params(), true).statusCode(200);
  }

  // --- A ticket that is not this request's ---

  @Test
  void aTicketOfAnotherRequest_expired_alteredOrForeign_isRefused() {
    Map<String, String> q = with("prompt", "login");
    Instant now = Instant.now();
    Instant requestedAt = now.minusSeconds(60);
    String good = tickets.issue(domain, requestOf(q), requestedAt);
    String token = signedInAt(now);

    Map<String, String> otherRequest = new LinkedHashMap<>(q);
    otherRequest.put("state", "another");
    // Signed in after it was issued, so that only its expiry is at fault.
    Instant longAgo = now.minus(OAuthReauthenticationTickets.TTL).minusSeconds(1);
    Domain other =
        dataService.createDomain("other.example.com", "Other", "https://other.example.com");
    AuthSession session =
        dataService.createSessionSignedInAt(user1, now, now, null, UUID.randomUUID().toString());

    String[] parts = good.split("\\.");
    String payload =
        new String(Base64.getUrlDecoder().decode(parts[1]), StandardCharsets.UTF_8)
            .replace(
                Long.toString(requestedAt.toEpochMilli()),
                Long.toString(requestedAt.toEpochMilli() - 1));
    String altered = parts[0] + "." + base64(payload) + "." + parts[2];
    String unsigned =
        base64("{\"alg\":\"none\",\"typ\":\"oauth-reauth+jwt\"}") + "." + parts[1] + ".";

    for (String bad :
        List.of(
            tickets.issue(domain, requestOf(otherRequest), requestedAt),
            tickets.issue(domain, requestOf(q), longAgo),
            tickets.issue(other, requestOf(q), requestedAt),
            altered,
            unsigned,
            testTokens.forSession(user1, session),
            "not-a-ticket",
            "")) {
      Map<String, String> attempt = new LinkedHashMap<>(q);
      attempt.put("reauthentication", bad);
      read(token, attempt).statusCode(400).body("code", equalTo(REQUIRED));
      post(token, attempt).statusCode(400).body("code", equalTo(REQUIRED));
    }
    assertEquals(0L, codes());

    // The same session with the right ticket passes.
    q.put("reauthentication", good);
    read(token, q).statusCode(200);
  }

  /** Each parameter counts, and an absent one is not an empty one. */
  @Test
  void aTicketIsBoundToEveryParameterOfTheRequest() {
    Instant now = Instant.now();
    String[] base = {clientId, REDIRECT, challenge(), STATE, "openid", null, null};
    String good = tickets.issue(domain, requestOf(base), now);

    assertTrue(tickets.verify(domain, requestOf(base), good).isPresent());
    for (int i = 0; i < base.length; i++) {
      String[] other = base.clone();
      other[i] = base[i] == null ? "" : base[i] + "x";
      assertTrue(tickets.verify(domain, requestOf(other), good).isEmpty(), "parameter " + i);
    }
  }

  private static OAuthReauthenticationTickets.Request requestOf(String[] p) {
    return new OAuthReauthenticationTickets.Request(p[0], p[1], p[2], p[3], p[4], p[5], p[6]);
  }

  @Test
  void aTicketIsNotAnAccessToken() {
    String ticket = ticketFor(with("prompt", "login"));

    given().auth().oauth2(ticket).when().get("/api/oauth/userinfo").then().statusCode(401);
    given().auth().oauth2(ticket).when().get("/api/users/me").then().statusCode(401);
  }

  // --- prompt=none ---

  @Test
  void promptNoneAndASessionTooOld_isLoginRequired_neverAForm() {
    String token = signedInAgo(Duration.ofHours(1));
    Map<String, String> q = with("max_age", "60");
    q.put("prompt", "none");

    read(token, q)
        .statusCode(200)
        .body("decision", equalTo("OFFER_RETURN"))
        .body("errorRedirectUri", containsString("error=login_required&state=" + STATE));

    post(token, params()).statusCode(200);
    read(token, q)
        .statusCode(200)
        .body("decision", equalTo("RETURN_ERROR"))
        .body("errorRedirectUri", containsString("error=login_required"));
    post(token, q, true).statusCode(400).body("code", equalTo(REQUIRED));
    assertEquals(1L, codes());

    // Recent enough: the consent covers it, without a screen.
    q.put("max_age", "7200");
    read(token, q).statusCode(200).body("decision", equalTo("ISSUE"));
  }

  // --- auth_time ---

  @Test
  void theIdTokenCarriesTheTimeOfTheSignIn_notOfTheExchange() {
    Instant signedInAt = Instant.now().minus(Duration.ofHours(1));
    String token = signedInAt(signedInAt);

    // No prompt, no max_age: auth_time is in every id_token whose time is known.
    JsonPath claims = idTokenClaims(exchange(codeFrom(post(token, params()))));

    assertInstanceOf(Number.class, claims.get("auth_time"));
    assertEquals(signedInAt.getEpochSecond(), claims.getLong("auth_time"));
    AuthSession application =
        sessionsOfUser1().stream()
            .filter(AuthSession::isOAuthApplication)
            .findFirst()
            .orElseThrow();
    assertNotNull(application.getAuthTime());
    assertEquals(signedInAt.getEpochSecond(), application.getAuthTime().getEpochSecond());
  }

  /** A code issued by the previous release holds no time: no claim, rather than a wrong one. */
  @Test
  void aCodeWithoutASignInTime_givesNoAuthTime() {
    String code = codeFrom(post(signedInAgo(Duration.ofHours(1)), params()));
    assertEquals(
        1,
        QuarkusTransaction.requiringNew()
            .call(() -> authorizationCodeRepository.update("authTime = null")));

    assertNull(idTokenClaims(exchange(code)).get("auth_time"));
  }

  @Test
  void aSiteSessionOlderThanTheColumn_readsItsCreation() {
    Instant createdAt = Instant.now().minus(Duration.ofHours(1));
    String token =
        testTokens.forSession(
            user1,
            dataService.createSessionSignedInAt(
                user1, null, createdAt, null, UUID.randomUUID().toString()));

    read(token, with("max_age", "60")).statusCode(400).body("code", equalTo(REQUIRED));
    read(token, with("max_age", "7200")).statusCode(200);
    assertEquals(
        createdAt.getEpochSecond(),
        idTokenClaims(exchange(codeFrom(post(token, with("max_age", "7200")))))
            .getLong("auth_time"));
  }

  @Test
  void anOlderSessionThatIsNotTheSitesOrTheApps_hasAnUnknownTime() {
    Instant createdAt = Instant.now();

    assertEquals(createdAt, new LiveSession(1L, null, null, null, null, createdAt).signInTime());
    assertNull(new LiveSession(1L, "karoo", null, null, null, createdAt).signInTime());
    assertNull(new LiveSession(1L, null, 2L, null, null, createdAt).signInTime());
  }

  @Test
  void refreshingTheTokenDoesNotMakeTheSignInYounger() {
    Instant signedInAt = Instant.now().minus(Duration.ofHours(1)).truncatedTo(ChronoUnit.MILLIS);
    String refreshToken = UUID.randomUUID().toString();
    dataService.createSessionSignedInAt(user1, signedInAt, signedInAt, null, refreshToken);

    String accessToken =
        given()
            .contentType(ContentType.JSON)
            .cookie("refresh_token", refreshToken)
            .when()
            .post("/api/auth/refresh")
            .then()
            .statusCode(200)
            .extract()
            .path("accessToken");

    read(accessToken, with("max_age", "60")).statusCode(400).body("code", equalTo(REQUIRED));
    List<AuthSession> sessions = sessionsOfUser1();
    assertEquals(1, sessions.size());
    assertEquals(signedInAt, sessions.getFirst().getAuthTime());
  }

  // --- The ticket's endpoint ---

  @Test
  void theTicketIsTakenWithoutASession_evenForAClientThatDoesNotExist() {
    Map<String, String> q = with("prompt", "login");
    q.put("client_id", "pdl_00000000000000000000000000000000");

    takeTicket(body(q))
        .statusCode(200)
        .header("Cache-Control", containsString("no-store"))
        .body("ticket", not(emptyOrNullString()))
        .body("expiresIn", equalTo(900));
  }

  @Test
  void theTicketIsRefusedToAnApplicationOrADevice_andForAMalformedRequest() {
    Map<String, Object> body = body(params());
    for (String token :
        List.of(testTokens.device(user1, "oauth:" + clientId), testTokens.device(user1, "karoo"))) {
      given()
          .auth()
          .oauth2(token)
          .contentType(ContentType.JSON)
          .body(body)
          .when()
          .post("/api/oauth/reauthentication")
          .then()
          .statusCode(403);
    }
    for (Map.Entry<String, String> bad :
        Map.of(
                "clientId", " ",
                "redirectUri", "javascript:alert(1)",
                "codeChallenge", "short",
                "state", "x".repeat(501),
                "nonce", "a\u202Eb")
            .entrySet()) {
      Map<String, Object> malformed = new HashMap<>(body);
      malformed.put(bad.getKey(), bad.getValue());
      takeTicket(malformed).statusCode(400);
    }
  }

  // --- Helpers ---

  private Map<String, String> params() {
    Map<String, String> q = new LinkedHashMap<>();
    q.put("response_type", "code");
    q.put("client_id", clientId);
    q.put("redirect_uri", REDIRECT);
    q.put("code_challenge", challenge());
    q.put("code_challenge_method", "S256");
    q.put("scope", "openid");
    q.put("state", STATE);
    return q;
  }

  private Map<String, String> with(String name, String value) {
    Map<String, String> q = params();
    q.put(name, value);
    return q;
  }

  /** The request as the body of the POSTs names it. */
  private static Map<String, Object> body(Map<String, String> q) {
    Map<String, Object> body = new HashMap<>();
    body.put("clientId", q.get("client_id"));
    body.put("redirectUri", q.get("redirect_uri"));
    body.put("codeChallenge", q.get("code_challenge"));
    body.put("scope", q.get("scope"));
    body.put("state", q.get("state"));
    return body;
  }

  private static OAuthReauthenticationTickets.Request requestOf(Map<String, String> q) {
    return new OAuthReauthenticationTickets.Request(
        q.get("client_id"),
        q.get("redirect_uri"),
        q.get("code_challenge"),
        q.get("state"),
        q.get("scope"),
        null,
        null);
  }

  private ValidatableResponse takeTicket(Map<String, Object> body) {
    return given()
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/oauth/reauthentication")
        .then();
  }

  private String ticketFor(Map<String, String> q) {
    return takeTicket(body(q)).statusCode(200).extract().path("ticket");
  }

  /** So that what follows is at least a millisecond after what precedes. */
  private static void pause() {
    try {
      Thread.sleep(5);
    } catch (InterruptedException e) {
      Thread.currentThread().interrupt();
      throw new IllegalStateException(e);
    }
  }

  /** The token of a new session of user1 on the site, signed in at {@code at}. */
  private String signedInAt(Instant at) {
    return testTokens.forSession(
        user1,
        dataService.createSessionSignedInAt(user1, at, at, null, UUID.randomUUID().toString()));
  }

  private String signedInAgo(Duration age) {
    return signedInAt(Instant.now().minus(age));
  }

  private ValidatableResponse read(String token, Map<String, String> query) {
    return given()
        .auth()
        .oauth2(token)
        .queryParams(new HashMap<>(query))
        .when()
        .get("/api/oauth/authorize")
        .then();
  }

  private ValidatableResponse post(String token, Map<String, String> q) {
    return post(token, q, false);
  }

  private ValidatableResponse post(String token, Map<String, String> q, boolean remembered) {
    Map<String, Object> body = body(q);
    body.put("codeChallengeMethod", "S256");
    body.put("confirmed", true);
    body.put("remembered", remembered);
    body.put("prompt", q.get("prompt"));
    body.put("maxAge", q.get("max_age"));
    body.put("reauthentication", q.get("reauthentication"));
    return given()
        .auth()
        .oauth2(token)
        .contentType(ContentType.JSON)
        .body(body)
        .when()
        .post("/api/oauth/authorize")
        .then();
  }

  private static String codeFrom(ValidatableResponse approval) {
    String location = approval.statusCode(200).extract().path("redirectUri");
    for (String pair : location.substring(REDIRECT.length() + 1).split("&")) {
      if (pair.startsWith("code=")) {
        return URLDecoder.decode(pair.substring(5), StandardCharsets.UTF_8);
      }
    }
    throw new AssertionError("No code in " + location);
  }

  private String exchange(String code) {
    return given()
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
        .path("id_token");
  }

  private static JsonPath idTokenClaims(String idToken) {
    JsonPath claims =
        new JsonPath(
            new String(
                Base64.getUrlDecoder().decode(idToken.split("\\.")[1]), StandardCharsets.UTF_8));
    assertEquals("http://localhost:5173", claims.getString("iss"));
    return claims;
  }

  private long codes() {
    return QuarkusTransaction.requiringNew().call(() -> authorizationCodeRepository.count());
  }

  private List<AuthSession> sessionsOfUser1() {
    return QuarkusTransaction.requiringNew()
        .call(() -> authSessionRepository.list("user.id", user1.getId()));
  }

  private static String base64(String value) {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString(value.getBytes(StandardCharsets.UTF_8));
  }

  private static String challenge() {
    try {
      return Base64.getUrlEncoder()
          .withoutPadding()
          .encodeToString(
              MessageDigest.getInstance("SHA-256")
                  .digest(VERIFIER.getBytes(StandardCharsets.US_ASCII)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }
}

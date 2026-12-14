package fr.pedalons.api.auth;

import static io.restassured.RestAssured.given;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.Pkce;
import fr.pedalons.common.TokenUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.ContentType;
import io.restassured.http.Cookie;
import io.restassured.path.json.JsonPath;
import io.restassured.response.Response;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

/** {@code GET /api/auth/central/callback} on an alias (docs/LEDGER_*.md API-269). */
@QuarkusTest
class CentralSignInCallbackTest extends AbstractCentralSignInTest {

  private static final String SECOND_HOST = "second.localhost";

  // --- Helpers ---

  /** start, issue, callback: the whole flow for user1, returning the callback's answer. */
  private Response signIn(String next, String refreshCookie) {
    Started s = start(next);
    String code = issueCodeFor(user1, s);
    return callbackOn(ALIAS_HOST, params(code, s.state(), issuer()), s.cookie(), refreshCookie);
  }

  private static String refreshTokenOf(Response callback) {
    Cookie real =
        callback.getDetailedCookies().getList("refresh_token").stream()
            .filter(c -> "/".equals(c.getPath()))
            .findFirst()
            .orElseThrow();
    return real.getValue();
  }

  private Optional<AuthSession> sessionOf(String refreshToken) {
    return QuarkusTransaction.requiringNew()
        .call(() -> sessionRepository.findByRefreshTokenHash(TokenUtils.hashToken(refreshToken)));
  }

  private Response refresh(String host, String refreshToken) {
    var spec = given().cookie("refresh_token", refreshToken).contentType(ContentType.JSON);
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    return spec.when().post("/api/auth/refresh");
  }

  private int status(String host, String token, String path) {
    var spec = given().auth().oauth2(token);
    if (host != null) {
      spec = spec.header("X-Forwarded-Host", host);
    }
    return spec.when().get(path).statusCode();
  }

  private void assertFailure(Response r, String key, String next) {
    assertFailure(r, ALIAS_ORIGIN, key, next);
  }

  private void assertFailure(Response r, String origin, String key, String next) {
    r.then().statusCode(302);
    assertEquals(
        origin + "/connexion?signin_error=" + key + "&next=" + enc(next), r.getHeader("Location"));
    assertNull(r.getCookie("refresh_token"));
    assertEquals(0, aliasSessionCount());
    assertBindingCleared(r);
  }

  private void assertBindingCleared(Response r) {
    Cookie cleared = r.detailedCookie(BINDING_COOKIE);
    assertNotNull(cleared);
    assertEquals(0, cleared.getMaxAge());
    assertEquals("/", cleared.getPath());
  }

  // --- The flow ---

  @Test
  void aWholeFlow_opensAnAliasSession_andSendsTheBrowserBack() {
    Response r = signIn("/sorties/sortie-du-dimanche", null);

    r.then().statusCode(302).header("Cache-Control", "no-store");
    assertEquals(ALIAS_ORIGIN + "/sorties/sortie-du-dimanche", r.getHeader("Location"));
    assertBindingCleared(r);
    Cookie refresh =
        r.getDetailedCookies().getList("refresh_token").stream()
            .filter(c -> "/".equals(c.getPath()))
            .findFirst()
            .orElseThrow();
    assertTrue(refresh.isHttpOnly());
    assertEquals("Lax", refresh.getSameSite());
    assertEquals(30 * 24 * 60 * 60, refresh.getMaxAge());
    assertNull(refresh.getDomain());

    AuthSession session = sessionOf(refresh.getValue()).orElseThrow();
    assertNull(session.getDeviceClient());
    assertEquals(alias.getId(), session.getAliasId());
    assertEquals(USER_AGENT, session.getUserAgent());
    assertEquals(CLIENT_IP, session.getIpAddress());
    assertEquals(0, codeCount());
  }

  @Test
  void theSessionRefreshesOnItsAliasOnly() {
    String refreshToken = refreshTokenOf(signIn("/", null));
    dataService.createDomainAlias(SECOND_HOST, domain, team1, "Second", "http://" + SECOND_HOST);

    assertEquals(403, refresh(null, refreshToken).statusCode());
    assertEquals(403, refresh(SECOND_HOST, refreshToken).statusCode());

    Response ok = refresh(ALIAS_HOST, refreshToken);
    ok.then().statusCode(200);
    String access = ok.path("accessToken");
    String payload =
        new String(Base64.getUrlDecoder().decode(access.split("\\.")[1]), StandardCharsets.UTF_8);
    JsonPath claims = JsonPath.from(payload);
    assertEquals(issuer(), claims.getString("iss"));
    assertNotNull(claims.getString("sid"));
    assertEquals("pedalons", claims.getString("client_id"));
  }

  @Test
  void theAccessTokenCountsOnItsAliasOnly_aMainSiteTokenStillCountsOnTheAlias() {
    String refreshToken = refreshTokenOf(signIn("/", null));
    dataService.createDomainAlias(SECOND_HOST, domain, team1, "Second", "http://" + SECOND_HOST);
    String access = refresh(ALIAS_HOST, refreshToken).path("accessToken");

    assertEquals(200, status(ALIAS_HOST, access, "/api/users/me"));
    assertEquals(401, status(null, access, "/api/users/me"));
    assertEquals(401, status(SECOND_HOST, access, "/api/users/me"));
    assertEquals(401, status(null, access, "/api/auth/passkeys/registration-options"));

    assertEquals(200, status(ALIAS_HOST, testTokens.site(user1), "/api/users/me"));
  }

  @Test
  void aSuccessfulCallbackEndsTheAliasSessionItReplaces_notAMainSiteOne() {
    String first = refreshTokenOf(signIn("/", null));
    String mainRefresh = "refresh-" + UUID.randomUUID();
    QuarkusTransaction.requiringNew()
        .run(() ->
            sessionRepository.persist(
                new AuthSession(
                    sessionRepository.getEntityManager().getReference(User.class, user1.getId()),
                    TokenUtils.hashToken(mainRefresh),
                    Instant.now().plus(Duration.ofDays(30)))));

    // This browser's cookie is a main-site session's: not an alias one, so not touched.
    signIn("/", mainRefresh).then().statusCode(302);
    assertTrue(sessionOf(mainRefresh).isPresent());
    assertTrue(sessionOf(first).isPresent());

    // This one is the alias's own: replaced, so ended.
    String second = refreshTokenOf(signIn("/", first));
    assertTrue(sessionOf(first).isEmpty());
    assertTrue(sessionOf(second).isPresent());
  }

  // --- Failures: each is a redirection to the sign-in page, and the code is spent ---

  @Test
  void withoutTheCookie_failsAsExpired_andTheCodeIsSpent() {
    Started s = start("/sorties/x");
    String code = issueCodeFor(user1, s);

    assertFailure(
        callbackOn(ALIAS_HOST, params(code, s.state(), issuer()), null, null), "expired", "/");
    assertEquals(0, codeCount());

    // The same code with the right cookie, now: gone.
    assertFailure(callback(code, s), "expired", "/sorties/x");
  }

  @Test
  void aDifferentState_failsAsExpired() {
    Started s = start("/sorties/x");
    String code = issueCodeFor(user1, s);
    String other = start("/").state();

    assertFailure(
        callbackOn(ALIAS_HOST, params(code, other, issuer()), s.cookie(), null),
        "expired",
        "/sorties/x");
    assertEquals(0, codeCount());
  }

  @Test
  void aCookieOfAnotherAlias_failsAsFailed() {
    dataService.createDomainAlias(SECOND_HOST, domain, team1, "Second", "http://" + SECOND_HOST);
    Started s = start("/");
    String code = issueCodeFor(user1, s);
    var response = startOn(SECOND_HOST, "/autre", null);
    String foreignCookie = response.getCookie(BINDING_COOKIE);
    String foreignState = query(response.getHeader("Location")).get("state");

    assertFailure(
        callbackOn(ALIAS_HOST, params(code, foreignState, issuer()), foreignCookie, null),
        "failed",
        "/autre");
    assertEquals(0, codeCount());
  }

  @Test
  void aWrongIssuer_failsAsFailed() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);

    assertFailure(
        callbackOn(ALIAS_HOST, params(code, s.state(), "http://evil.example"), s.cookie(), null),
        "failed",
        "/");
    assertEquals(0, codeCount());
  }

  @Test
  void anUnknownCode_andAMissingCode_failAsExpired() {
    Started s = start("/");

    assertFailure(
        callbackOn(ALIAS_HOST, params("no-such-code", s.state(), issuer()), s.cookie(), null),
        "expired",
        "/");
    assertFailure(
        callbackOn(ALIAS_HOST, params(null, s.state(), issuer()), s.cookie(), null),
        "expired",
        "/");
  }

  @Test
  void anExpiredCode_failsAsExpired() {
    Started s = start("/");
    String code =
        insertCode(
            user1,
            clientId(),
            ALIAS_ORIGIN + CALLBACK,
            Pkce.challengeOf(s.parsed().verifier()),
            Instant.now().minusSeconds(5));

    assertFailure(callback(code, s), "expired", "/");
    assertEquals(0, codeCount());
  }

  @Test
  void aCodeOfAnotherAlias_orOfADeclaredApplication_failsAsFailed() {
    Started s = start("/");
    String challenge = Pkce.challengeOf(s.parsed().verifier());

    String otherAlias = insertCode(user1, "alias:0000000000abc", challenge);
    assertFailure(callback(otherAlias, s), "failed", "/");

    String application = insertCode(user1, "pdl_0123456789abcdef0123456789abcdef", challenge);
    assertFailure(callback(application, s), "failed", "/");
    assertEquals(0, codeCount());
  }

  @Test
  void anAliasWhoseBaseUrlChangedBetweenIssueAndCallback_failsAsFailed() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);

    setAliasBaseUrl("http://club.localhost:8443");

    assertFailure(callback(code, s), "http://club.localhost:8443", "failed", "/");
    assertEquals(0, codeCount());
  }

  /** A session of an alias is tied to it by {@code sid}: without the target form, nothing of it. */
  @Test
  void withTheTokenFormSwitchedOff_anAliasSessionNoLongerRefreshes() {
    String refreshToken = refreshTokenOf(signIn("/", null));

    tokenSigner.setOidcFormForTest(false);

    assertEquals(400, refresh(ALIAS_HOST, refreshToken).statusCode());
  }

  @Test
  void withTheTokenFormSwitchedOffBeforeTheCallback_noSessionOpens_andTheCodeIsSpent() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);

    tokenSigner.setOidcFormForTest(false);

    assertFailure(callback(code, s), "unavailable", "/");
    assertEquals(0, codeCount());
    assertEquals(0, aliasSessionCount());
  }

  @Test
  void aWrongVerifier_failsAsFailed() {
    Started s = start("/");
    String code = insertCode(user1, clientId(), Pkce.challengeOf("x".repeat(43)));

    assertFailure(callback(code, s), "failed", "/");
    assertEquals(0, codeCount());
  }

  @Test
  void aDeletedMember_failsAsFailed() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);
    dataService.deleteUser(user1);

    assertFailure(callback(code, s), "failed", "/");
  }

  @Test
  void replayingTheCallback_failsAsExpired() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);
    callback(code, s).then().statusCode(302);
    assertEquals(1, aliasSessionCount());

    Response replay = callback(code, s);

    replay.then().statusCode(302);
    assertEquals(
        ALIAS_ORIGIN + "/connexion?signin_error=expired&next=%2F", replay.getHeader("Location"));
    assertNull(replay.getCookie("refresh_token"));
    assertEquals(1, aliasSessionCount());
  }

  // --- Cancelling ---

  @Test
  void cancelling_withTheRightState_goesBackToTheStartingPage_withoutASession() {
    Started s = start("/sorties/x");
    String code = issueCodeFor(user1, s);

    Response r =
        callbackOn(
            ALIAS_HOST, Map.of("error", "access_denied", "state", s.state()), s.cookie(), null);

    r.then().statusCode(302);
    assertEquals(ALIAS_ORIGIN + "/sorties/x", r.getHeader("Location"));
    assertNull(r.getCookie("refresh_token"));
    assertBindingCleared(r);
    assertEquals(0, aliasSessionCount());
    assertEquals(1, codeCount());
    assertFalse(code.isEmpty());
  }

  @Test
  void cancelling_withAnotherState_goesToTheRoot() {
    Started s = start("/sorties/x");
    String other = start("/").state();

    Response r =
        callbackOn(ALIAS_HOST, Map.of("error", "access_denied", "state", other), s.cookie(), null);

    r.then().statusCode(302);
    assertEquals(ALIAS_ORIGIN + "/", r.getHeader("Location"));
    assertEquals(0, aliasSessionCount());
  }

  // --- Other hosts ---

  @Test
  void onTheMainSite_goesToTheRoot() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);

    Response r = callbackOn(null, params(code, s.state(), issuer()), s.cookie(), null);

    r.then().statusCode(302);
    assertEquals(issuer() + "/", r.getHeader("Location"));
    assertEquals(0, aliasSessionCount());
  }

  @Test
  void anAliasDisabledBetweenIssueAndCallback_isNotFound_andOpensNothing() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);
    dataService.setDomainAliasActive(alias, false);

    callbackOn(ALIAS_HOST, params(code, s.state(), issuer()), s.cookie(), null)
        .then()
        .statusCode(404)
        .body("code", equalTo("DOMAIN_NOT_FOUND"));
    assertEquals(0, aliasSessionCount());
  }

  @Test
  void aCentralCodeIsNoOAuthCode_andIsSpentByTryingIt() {
    Started s = start("/");
    String code = issueCodeFor(user1, s);

    given()
        .contentType(ContentType.URLENC)
        .formParams(
            Map.of(
                "grant_type",
                "authorization_code",
                "code",
                code,
                "client_id",
                clientId(),
                "redirect_uri",
                ALIAS_ORIGIN + CALLBACK,
                "code_verifier",
                s.parsed().verifier()))
        .when()
        .post("/api/oauth/token")
        .then()
        .statusCode(400)
        .body("error", equalTo("invalid_grant"));

    assertFailure(callback(code, s), "expired", "/");
  }
}

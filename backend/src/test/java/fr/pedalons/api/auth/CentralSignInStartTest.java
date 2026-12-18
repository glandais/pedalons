package fr.pedalons.api.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.Pkce;
import fr.pedalons.service.auth.CentralSignInCookie;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.http.Cookie;
import io.restassured.response.Response;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** {@code GET /api/auth/central/start} (docs/LEDGER_*.md API-269). */
@QuarkusTest
class CentralSignInStartTest extends AbstractCentralSignInTest {

  @Test
  void onAnAlias_sendsTheBrowserToTheMainSiteWithAStateAndAChallenge() {
    Response response = startOn(ALIAS_HOST, "/sorties/sortie-du-dimanche", null);

    response.then().statusCode(302).header("Cache-Control", "no-store");
    String location = response.getHeader("Location");
    assertTrue(
        location.startsWith(
            issuer() + "/connexion/site?client_id=alias%3A" + aliasTsid() + "&state="),
        location);
    Map<String, String> q = query(location);
    assertEquals(clientId(), q.get("client_id"));
    assertEquals(43, q.get("state").length());
    assertEquals(43, q.get("code_challenge").length());
    assertEquals("S256", q.get("code_challenge_method"));
    assertEquals("/sorties/sortie-du-dimanche", q.get("next"));
    assertFalse(q.containsKey("mode"));
  }

  @Test
  void theBindingCookieHoldsTheStateAndTheVerifierOfTheChallenge() {
    Response response = startOn(ALIAS_HOST, "/sorties/x?a=1", null);

    Cookie cookie = response.detailedCookie(BINDING_COOKIE);
    assertNotNull(cookie);
    assertEquals("/", cookie.getPath());
    assertEquals(600, cookie.getMaxAge());
    assertTrue(cookie.isHttpOnly());
    assertEquals("Lax", cookie.getSameSite());
    assertNull(cookie.getDomain());

    Map<String, String> q = query(response.getHeader("Location"));
    var parsed = CentralSignInCookie.parse(cookie.getValue()).orElseThrow();
    assertEquals(aliasTsid(), parsed.aliasTsid());
    assertEquals(q.get("state"), parsed.state());
    assertEquals(q.get("code_challenge"), Pkce.challengeOf(parsed.verifier()));
    assertEquals("/sorties/x?a=1", parsed.next());
  }

  @Test
  void modeRegisterIsPassedOn_anyOtherValueIsIgnored() {
    Map<String, String> register =
        query(startOn(ALIAS_HOST, "/", "register").getHeader("Location"));
    assertEquals("register", register.get("mode"));

    Map<String, String> other = query(startOn(ALIAS_HOST, "/", "admin").getHeader("Location"));
    assertFalse(other.containsKey("mode"));
  }

  @Test
  void modeForgotIsPassedOn() {
    Map<String, String> forgot = query(startOn(ALIAS_HOST, "/", "forgot").getHeader("Location"));
    assertEquals("forgot", forgot.get("mode"));
  }

  @Test
  void onTheMainSite_modeForgotIsNotTurnedIntoAnything() {
    String location = startOn(null, "/", "forgot").getHeader("Location");
    assertEquals(issuer() + "/connexion?next=%2F", location);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"//evil.example", "/\\evil.example", "https://evil.example", "/%zz", "evil"})
  void aDangerousNextBecomesTheRoot(String next) {
    Response response = startOn(ALIAS_HOST, next, null);

    assertEquals("/", query(response.getHeader("Location")).get("next"));
    assertEquals(
        "/", CentralSignInCookie.parse(response.getCookie(BINDING_COOKIE)).orElseThrow().next());
  }

  @Test
  void writesNothingInTheDatabase() {
    long codes = codeCount();
    long sessions = aliasSessionCount();

    startOn(ALIAS_HOST, "/", null).then().statusCode(302);

    assertEquals(codes, codeCount());
    assertEquals(sessions, aliasSessionCount());
  }

  @Test
  void onTheMainSite_sendsTheBrowserToItsOwnSignInPage_withoutACookie() {
    Response response = startOn(null, "/sorties/x", null);

    response.then().statusCode(302);
    assertEquals(issuer() + "/connexion?next=%2Fsorties%2Fx", response.getHeader("Location"));
    assertNull(response.detailedCookie(BINDING_COOKIE));
  }

  @Test
  void anAliasWhoseBaseUrlDoesNotNameItsHost_isUnavailable() {
    setAliasBaseUrl("http://elsewhere.localhost");

    Response response = startOn(ALIAS_HOST, "/", null);

    response.then().statusCode(302);
    assertEquals(
        "https://" + ALIAS_HOST + "/connexion?signin_error=unavailable",
        response.getHeader("Location"));
    assertNull(response.detailedCookie(BINDING_COOKIE));
  }

  @Test
  void whileTheTokenFormIsThePreviousOne_isUnavailable() {
    tokenSigner.setOidcFormForTest(false);

    Response response = startOn(ALIAS_HOST, "/", null);

    response.then().statusCode(302);
    assertEquals(
        ALIAS_ORIGIN + "/connexion?signin_error=unavailable", response.getHeader("Location"));
    assertNull(response.detailedCookie(BINDING_COOKIE));
  }
}

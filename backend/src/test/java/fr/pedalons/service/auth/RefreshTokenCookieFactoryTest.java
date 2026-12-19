package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.service.security.ResolvedSite;
import jakarta.ws.rs.core.HttpHeaders;
import jakarta.ws.rs.core.NewCookie;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.mockito.Mockito;

/** docs/LEDGER_*.md SEC-61. */
class RefreshTokenCookieFactoryTest {

  private static final String NEW = "__Host-refresh_token";
  private static final String OLD = "refresh_token";

  private static String select(boolean secure, boolean oldAllowed, Map<String, String> cookies) {
    return RefreshTokenCookieFactory.select(secure, oldAllowed, cookies::get);
  }

  private static RefreshTokenCookieFactory factory(boolean secure) {
    RefreshTokenCookieFactory f = new RefreshTokenCookieFactory();
    f.cookieSecure = secure;
    f.cookieSameSite = "lax";
    f.refreshTokenExpiryDays = 30;
    return f;
  }

  @Test
  void namesFollowTheSecureFlag() {
    assertEquals(NEW, RefreshTokenCookieFactory.name(true));
    assertEquals(OLD, RefreshTokenCookieFactory.name(false));
    assertEquals(NEW, factory(true).currentName());
    assertEquals(OLD, factory(false).currentName());
  }

  @Test
  void newNameWinsOverOld() {
    assertEquals("n", select(true, true, Map.of(NEW, "n", OLD, "o")));
  }

  @Test
  void newNameWinsEvenBlank() {
    assertEquals("", select(true, true, Map.of(NEW, "", OLD, "o")));
    assertEquals(" ", select(true, true, Map.of(NEW, " ", OLD, "o")));
  }

  @Test
  void oldNameReadAloneOffAnAlias() {
    assertEquals("o", select(true, true, Map.of(OLD, "o")));
  }

  @Test
  void oldNameRefusedOnAnAliasOrAnUnresolvedSite() {
    assertNull(select(true, false, Map.of(OLD, "o")));
    assertEquals("n", select(true, false, Map.of(NEW, "n", OLD, "o")));
    assertFalse(RefreshTokenCookieFactory.oldNameAllowed(null));
  }

  @Test
  void oldNameAllowedOnTheMainSiteOnly() {
    Domain domain = new Domain();
    assertTrue(RefreshTokenCookieFactory.oldNameAllowed(ResolvedSite.ofDomain(domain)));
    ResolvedSite alias =
        new ResolvedSite(domain, "club.test", "https://club.test", "Club", null, 1L, 2L, true);
    assertFalse(RefreshTokenCookieFactory.oldNameAllowed(alias));
  }

  @Test
  void notSecureReadsThePlainNameOnly() {
    assertEquals("o", select(false, true, Map.of(OLD, "o")));
    assertNull(select(false, true, Map.of(NEW, "n")));
  }

  @Test
  void noCookieMeansNull() {
    assertNull(select(true, true, Map.of()));
    assertNull(select(false, true, Map.of()));
  }

  @Test
  void carriesAnyLooksAtBothNames() {
    assertTrue(RefreshTokenCookieFactory.carriesAny(Map.of(NEW, "")::get));
    assertTrue(RefreshTokenCookieFactory.carriesAny(Map.of(OLD, "x")::get));
    assertFalse(RefreshTokenCookieFactory.carriesAny(Map.<String, String>of()::get));
  }

  @Test
  void issueSecureRemovesOldNameThenSetsTheHostCookieLast() {
    NewCookie[] c = factory(true).issue("tok");
    assertEquals(3, c.length);
    assertRemoval(c[0], OLD, "/", true);
    assertRemoval(c[1], OLD, "/api", true);
    assertEquals(NEW, c[2].getName());
    assertEquals("tok", c[2].getValue());
    assertEquals("/", c[2].getPath());
    assertNull(c[2].getDomain());
    assertTrue(c[2].isSecure());
    assertTrue(c[2].isHttpOnly());
    assertEquals(30 * 24 * 3600, c[2].getMaxAge());
    assertEquals(NewCookie.SameSite.LAX, c[2].getSameSite());
  }

  @Test
  void issueNotSecureIsAsItWasBefore() {
    NewCookie[] c = factory(false).issue("tok");
    assertEquals(2, c.length);
    assertRemoval(c[0], OLD, "/api", false);
    assertEquals(OLD, c[1].getName());
    assertEquals("tok", c[1].getValue());
    assertEquals("/", c[1].getPath());
    assertFalse(c[1].isSecure());
  }

  @Test
  void revokeSecureClearsBothNames() {
    NewCookie[] c = factory(true).revoke();
    assertEquals(3, c.length);
    assertRemoval(c[0], OLD, "/", true);
    assertRemoval(c[1], OLD, "/api", true);
    assertRemoval(c[2], NEW, "/", true);
    assertNull(c[2].getDomain());
  }

  @Test
  void revokeNotSecureClearsBothPaths() {
    NewCookie[] c = factory(false).revoke();
    assertEquals(2, c.length);
    assertRemoval(c[0], OLD, "/api", false);
    assertRemoval(c[1], OLD, "/", false);
  }

  private static String header(String... lines) {
    HttpHeaders h = Mockito.mock(HttpHeaders.class);
    Mockito.when(h.getRequestHeader(HttpHeaders.COOKIE)).thenReturn(List.of(lines));
    return RefreshTokenCookieFactory.cookieValue(h, NEW);
  }

  @Test
  void cookieValueSplitsOnSemicolonsOnly() {
    assertEquals("a", header("x=1; __Host-refresh_token=a; y=2"));
    assertEquals("a", header("__Host-refresh_token=\"a\""));
    assertNull(header("x=1; y=2"));
    assertNull(header("evil__Host-refresh_token=a"));
  }

  @Test
  void cookieValueIgnoresAHostNameSmuggledAfterAComma() {
    assertNull(header("x=1,__Host-refresh_token=evil"));
    assertEquals("legit", header("__Host-refresh_token=legit; x=1,__Host-refresh_token=evil"));
    assertEquals("legit", header("x=1,__Host-refresh_token=evil; __Host-refresh_token=legit"));
  }

  @Test
  void cookieValueWithoutAHeaderIsNull() {
    HttpHeaders h = Mockito.mock(HttpHeaders.class);
    assertNull(RefreshTokenCookieFactory.cookieValue(h, NEW));
  }

  private static void assertRemoval(NewCookie c, String name, String path, boolean secure) {
    assertEquals(name, c.getName());
    assertEquals("", c.getValue());
    assertEquals(path, c.getPath());
    assertEquals(0, c.getMaxAge());
    assertEquals(secure, c.isSecure());
  }
}

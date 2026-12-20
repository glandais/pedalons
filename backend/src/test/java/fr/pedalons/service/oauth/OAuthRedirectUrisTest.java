package fr.pedalons.service.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.OAuthRedirectKind;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** docs/LEDGER_*.md API-201: the table of cases of the return-address rules (RFC 8252). */
class OAuthRedirectUrisTest {

  private static void assertNormalizes(String raw, String expected, OAuthRedirectKind kind) {
    OAuthRedirectUris.Normalized n = OAuthRedirectUris.normalize(raw);
    assertEquals(expected, n.uri());
    assertEquals(kind, n.kind());
  }

  @Test
  void normalize_https() {
    assertNormalizes(
        "https://app.example.org/callback",
        "https://app.example.org/callback",
        OAuthRedirectKind.HTTPS);
    assertNormalizes(
        "HTTPS://App.Example.org:443/cb?x=1",
        "https://app.example.org/cb?x=1",
        OAuthRedirectKind.HTTPS);
    assertNormalizes(
        "https://app.example.org:8443/cb",
        "https://app.example.org:8443/cb",
        OAuthRedirectKind.HTTPS);
    assertNormalizes("https://a.example", "https://a.example", OAuthRedirectKind.HTTPS);
    assertNormalizes(" https://a.example/ ", "https://a.example/", OAuthRedirectKind.HTTPS);
  }

  @Test
  void normalize_anHttpsAddressToThisMachineIsALoopbackOne() {
    // Any program of the device may listen on that port (RFC 8252 §8.6, docs/LEDGER_*.md API-270).
    assertNormalizes(
        "https://localhost:8443/cb", "https://localhost:8443/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes("https://127.0.0.1/cb", "https://127.0.0.1/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes("https://[::1]/cb", "https://[::1]/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes(
        "https://app.localhost/cb", "https://app.localhost/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes("https://127.1.2.3/cb", "https://127.1.2.3/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes("https://localhost./cb", "https://localhost./cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes(
        "https://0.0.0.0:8443/cb", "https://0.0.0.0:8443/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes(
        "https://[0:0:0:0:0:0:0:1]/cb", "https://[0:0:0:0:0:0:0:1]/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes(
        "https://[::ffff:127.0.0.1]/cb",
        "https://[::ffff:127.0.0.1]/cb",
        OAuthRedirectKind.LOOPBACK);
    // A host that merely resembles it is a plain one.
    assertNormalizes(
        "https://localhost.example.org/cb",
        "https://localhost.example.org/cb",
        OAuthRedirectKind.HTTPS);
  }

  @Test
  void match_anHttpsAddressToThisMachineIsLoopback_andStaysExact() {
    List<String> registered = List.of("https://localhost:8443/cb");

    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(registered, "https://localhost:8443/cb"));
    // No free port for https: only the loopback http form has one.
    assertEquals(
        Optional.empty(), OAuthRedirectUris.match(registered, "https://localhost:9000/cb"));
  }

  @Test
  void normalize_loopbackDropsThePort() {
    assertNormalizes("http://127.0.0.1:8080/cb", "http://127.0.0.1/cb", OAuthRedirectKind.LOOPBACK);
    assertNormalizes("http://[::1]/cb", "http://[::1]/cb", OAuthRedirectKind.LOOPBACK);
  }

  @Test
  void normalize_privateScheme() {
    assertNormalizes(
        "com.example.app:/oauth2redirect",
        "com.example.app:/oauth2redirect",
        OAuthRedirectKind.PRIVATE_SCHEME);
    assertNormalizes(
        "Com.Example.App://cb", "com.example.app://cb", OAuthRedirectKind.PRIVATE_SCHEME);
    assertNormalizes("com.example.app:cb", "com.example.app:cb", OAuthRedirectKind.PRIVATE_SCHEME);
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "http://localhost:3000/cb",
        "http://app.example.org/cb",
        "http://192.168.1.2/cb",
        "pedalons://cb",
        "myapp:/cb",
        "fr.pedalons.app:/cb",
        "fr.pedalons:/cb",
        "javascript:alert(1)",
        "data:text/html,x",
        "file:///etc",
        "https://app.example.org/cb#x",
        "https://app.example.org/cb#",
        "https://pedalons.fr@evil.example/cb",
        "https://app.example.org/c b",
        "https://app.example.org/‮cb",
        "https://app.example.org/cb\nx",
        "/callback",
        "https:///cb",
        "https:x",
        "",
        "   "
      })
  void normalize_refuses(String raw) {
    BadRequestException e =
        assertThrows(BadRequestException.class, () -> OAuthRedirectUris.normalize(raw));
    assertEquals(ErrorCode.OAUTH_REDIRECT_URI_INVALID, e.getErrorCode());
  }

  @Test
  void normalize_refusesMoreThan2000Characters() {
    String long2001 = "https://a.example/" + "x".repeat(2001 - 18);
    assertEquals(2001, long2001.length());
    assertThrows(BadRequestException.class, () -> OAuthRedirectUris.normalize(long2001));
  }

  @Test
  void normalizeAll_keepsTheOrder() {
    assertEquals(
        List.of("https://b.example/cb", "https://a.example/cb"),
        OAuthRedirectUris.normalizeAll(List.of("https://b.example/cb", "https://A.example/cb")));
  }

  @Test
  void normalizeAll_refusesEmptyAndMoreThanFive() {
    assertEquals(
        ErrorCode.VALIDATION,
        assertThrows(BadRequestException.class, () -> OAuthRedirectUris.normalizeAll(List.of()))
            .getErrorCode());
    List<String> six =
        List.of("a", "b", "c", "d", "e", "f").stream()
            .map(s -> "https://" + s + ".example/cb")
            .toList();
    assertEquals(
        ErrorCode.VALIDATION,
        assertThrows(BadRequestException.class, () -> OAuthRedirectUris.normalizeAll(six))
            .getErrorCode());
    assertEquals(5, OAuthRedirectUris.normalizeAll(six.subList(0, 5)).size());
  }

  @Test
  void normalizeAll_refusesADuplicateAfterNormalization() {
    BadRequestException e =
        assertThrows(
            BadRequestException.class,
            () ->
                OAuthRedirectUris.normalizeAll(
                    List.of("https://A.example/cb", "https://a.example/cb")));
    assertEquals(ErrorCode.OAUTH_REDIRECT_URI_INVALID, e.getErrorCode());
  }

  @Test
  void match_httpsIsExact() {
    List<String> registered = List.of("https://app.example.org/cb");
    assertEquals(
        Optional.of(OAuthRedirectKind.HTTPS),
        OAuthRedirectUris.match(registered, "https://app.example.org/cb"));
    for (String presented :
        List.of(
            "https://app.example.org/cb?x=1",
            "https://app.example.org/cb/",
            "HTTPS://app.example.org/cb")) {
      assertTrue(OAuthRedirectUris.match(registered, presented).isEmpty(), presented);
    }
  }

  @Test
  void match_loopbackAcceptsAnyPort() {
    List<String> registered = List.of("http://127.0.0.1/cb");
    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(registered, "http://127.0.0.1:49152/cb"));
    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(registered, "http://127.0.0.1/cb"));
    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(List.of("http://[::1]/cb"), "http://[::1]:5000/cb"));
    for (String presented :
        List.of(
            "http://127.0.0.1:49152/other",
            "http://[::1]:49152/cb",
            "http://127.0.0.1:0/cb",
            "http://127.0.0.1:65536/cb")) {
      assertTrue(OAuthRedirectUris.match(registered, presented).isEmpty(), presented);
    }
    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(registered, "http://127.0.0.1:65535/cb"));
  }

  @Test
  void match_privateSchemeIsExact() {
    List<String> registered = List.of("com.example.app:/cb");
    assertEquals(
        Optional.of(OAuthRedirectKind.PRIVATE_SCHEME),
        OAuthRedirectUris.match(registered, "com.example.app:/cb"));
    assertTrue(OAuthRedirectUris.match(registered, "com.example.app://cb").isEmpty());
  }

  @Test
  void kindOf() {
    assertEquals(OAuthRedirectKind.HTTPS, OAuthRedirectUris.kindOf("https://a.example/cb"));
    assertEquals(OAuthRedirectKind.LOOPBACK, OAuthRedirectUris.kindOf("http://127.0.0.1/cb"));
    assertEquals(OAuthRedirectKind.PRIVATE_SCHEME, OAuthRedirectUris.kindOf("com.example.app:/cb"));
  }

  @Test
  void isUsable() {
    assertTrue(OAuthRedirectUris.isUsable("https://a.example/cb"));
    assertTrue(OAuthRedirectUris.isUsable("anything.at.all://x?y=1"));
    assertEquals(false, OAuthRedirectUris.isUsable("javascript:alert(1)"));
    assertEquals(false, OAuthRedirectUris.isUsable("https://a.example/cb#f"));
    assertEquals(false, OAuthRedirectUris.isUsable("https://pedalons.fr@evil.example/"));
    assertEquals(false, OAuthRedirectUris.isUsable("/relative"));
  }

  @Test
  void httpLocalhost_isForAMetadataDocumentOnly() {
    assertThrows(
        BadRequestException.class, () -> OAuthRedirectUris.normalize("http://localhost/cb"));
    OAuthRedirectUris.Normalized n =
        OAuthRedirectUris.normalizeForMetadataDocument("http://LocalHost:4711/cb");
    assertEquals("http://localhost/cb", n.uri());
    assertEquals(OAuthRedirectKind.LOOPBACK, n.kind());
    assertEquals(
        Optional.of(OAuthRedirectKind.LOOPBACK),
        OAuthRedirectUris.match(List.of("http://localhost/cb"), "http://localhost:4711/cb"));
    assertEquals(
        Optional.empty(),
        OAuthRedirectUris.match(List.of("http://localhost/cb"), "http://localhost:0/cb"));
    assertThrows(
        BadRequestException.class,
        () -> OAuthRedirectUris.normalizeForMetadataDocument("http://example.org/cb"));
  }

  @Test
  void redirectHostOf_namesTheHostOfAnHttpAddressOnly() {
    assertEquals(
        "client.example.org", OAuthRedirectUris.redirectHostOf("https://Client.example.org/cb"));
    assertEquals("127.0.0.1", OAuthRedirectUris.redirectHostOf("http://127.0.0.1/cb"));
    assertEquals(null, OAuthRedirectUris.redirectHostOf("com.example.app://cb"));
  }
}

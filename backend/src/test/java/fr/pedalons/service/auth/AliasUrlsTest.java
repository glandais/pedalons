package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-269. */
class AliasUrlsTest {

  private static final String HOST = "club.example";

  @Test
  void acceptsTheAliasOwnOrigin() {
    assertEquals(
        Optional.of("https://club.example"), AliasUrls.origin(HOST, "https://club.example"));
    assertEquals(
        Optional.of("https://club.example"), AliasUrls.origin(HOST, " https://club.example/ "));
    assertEquals(
        Optional.of("https://club.example"), AliasUrls.origin(HOST, "https://CLUB.example:443"));
    assertEquals(
        Optional.of("https://club.example:8443"),
        AliasUrls.origin(HOST, "https://club.example:8443"));
    assertEquals(
        Optional.of("http://pin.localhost:8190"),
        AliasUrls.origin("pin.localhost", "http://pin.localhost:8190"));
  }

  @Test
  void callbackAppendsThePath() {
    assertEquals(
        Optional.of("https://club.example/api/auth/central/callback"),
        AliasUrls.callback(HOST, "https://club.example"));
    assertTrue(AliasUrls.callback(HOST, "https://other.example").isEmpty());
  }

  @Test
  void refusesEveryOtherForm() {
    assertTrue(AliasUrls.origin(HOST, "http://club.example").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://other.example").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://sub.club.example").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://x@club.example").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://club.example/a").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://club.example?a=1").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "https://club.example#a").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "club.example").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "not a url").isEmpty());
    assertTrue(AliasUrls.origin(HOST, "").isEmpty());
  }
}

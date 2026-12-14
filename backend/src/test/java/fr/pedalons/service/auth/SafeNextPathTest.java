package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** docs/LEDGER_*.md API-269. */
class SafeNextPathTest {

  @ParameterizedTest
  @ValueSource(
      strings = {
        "/",
        "/sorties/x?a=1#b",
        "/invitation?token=AbC-_9",
        "/api/export/download?token=x",
        "/%2F%2Fevil",
        "/a%20b"
      })
  void accepts(String path) {
    assertEquals(path, SafeNextPath.check(path).orElseThrow());
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "//evil.example",
        "/.//evil.example",
        "/a/..//evil.example",
        "/%2e//evil.example",
        "/a/%2E%2e/evil",
        "/a//b",
        "/\\evil.example",
        "/\tevil",
        "https://evil.example",
        "evil",
        "",
        "/a b",
        "/%zz",
        "/a%2",
        "/a#b#c",
        "/a\"b",
        "/a<b"
      })
  void refuses(String path) {
    assertTrue(SafeNextPath.check(path).isEmpty(), path);
    assertEquals("/", SafeNextPath.orRoot(path));
  }

  @Test
  void refusesNullAndTooLong() {
    assertTrue(SafeNextPath.check(null).isEmpty());
    assertEquals("/", SafeNextPath.orRoot(null));
    assertTrue(SafeNextPath.check("/" + "a".repeat(SafeNextPath.MAX_LENGTH - 1)).isPresent());
    assertTrue(SafeNextPath.check("/" + "a".repeat(SafeNextPath.MAX_LENGTH)).isEmpty());
  }
}

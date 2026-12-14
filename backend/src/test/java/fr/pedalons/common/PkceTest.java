package fr.pedalons.common;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-269. */
class PkceTest {

  @Test
  void challengeOf_matchesRfc7636AppendixB() {
    assertEquals(
        "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
        Pkce.challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"));
  }

  @Test
  void verifier_acceptsUnreservedCharactersOf43To128() {
    assertTrue(Pkce.VERIFIER.matcher("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk").matches());
    assertTrue(Pkce.VERIFIER.matcher("a".repeat(128)).matches());
    assertFalse(Pkce.VERIFIER.matcher("a".repeat(42)).matches());
    assertFalse(Pkce.VERIFIER.matcher("a".repeat(129)).matches());
    assertFalse(Pkce.VERIFIER.matcher("a".repeat(42) + "!").matches());
  }
}

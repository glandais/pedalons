package fr.pedalons.service.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-201: the generated public identifier of a declared application. */
class OAuthClientIdsTest {

  @Test
  void generate_hasTheDocumentedForm() {
    assertTrue(OAuthClientIds.generate().matches("^pdl_[0-9a-f]{32}$"));
  }

  @Test
  void generate_neverRepeatsAndHasNoReservedSeparator() {
    Set<String> seen = new HashSet<>();
    for (int i = 0; i < 1000; i++) {
      String id = OAuthClientIds.generate();
      assertFalse(id.contains(":"));
      assertFalse(id.contains("/"));
      assertEquals(36, id.length());
      assertTrue(seen.add(id));
    }
  }
}

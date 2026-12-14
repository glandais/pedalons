package fr.pedalons.service.auth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import org.junit.jupiter.api.Test;

/** docs/LEDGER_*.md API-269. */
class CentralSignInCookieTest {

  private static final String TSID = "0kx2a3b4c5d6e";
  private static final String STATE = "s".repeat(43);
  private static final String VERIFIER = "v".repeat(43);

  private static String b64(String s) {
    return Base64.getUrlEncoder()
        .withoutPadding()
        .encodeToString(s.getBytes(StandardCharsets.UTF_8));
  }

  @Test
  void roundTrips() {
    String raw = CentralSignInCookie.format(TSID, STATE, VERIFIER, "/invitation?token=T#a");
    var parsed = CentralSignInCookie.parse(raw).orElseThrow();
    assertEquals(TSID, parsed.aliasTsid());
    assertEquals(STATE, parsed.state());
    assertEquals(VERIFIER, parsed.verifier());
    assertEquals("/invitation?token=T#a", parsed.next());
  }

  @Test
  void refusesMalformedValues() {
    String ok = b64("/");
    assertTrue(CentralSignInCookie.parse(null).isEmpty());
    assertTrue(CentralSignInCookie.parse("").isEmpty());
    assertTrue(CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + VERIFIER).isEmpty());
    assertTrue(
        CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + VERIFIER + "." + ok + ".x")
            .isEmpty());
    assertTrue(
        CentralSignInCookie.parse("2." + TSID + "." + STATE + "." + VERIFIER + "." + ok).isEmpty());
    assertTrue(CentralSignInCookie.parse("1.SHORT." + STATE + "." + VERIFIER + "." + ok).isEmpty());
    assertTrue(
        CentralSignInCookie.parse("1." + TSID + "." + "s".repeat(42) + "." + VERIFIER + "." + ok)
            .isEmpty());
    assertTrue(
        CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + "v".repeat(44) + "." + ok)
            .isEmpty());
    assertTrue(
        CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + VERIFIER + ".!!!").isEmpty());
    assertTrue(
        CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + VERIFIER + ".a").isEmpty());
  }

  @Test
  void refusesANextTheSafePathRefuses() {
    for (String next : new String[] {"//evil", "/\\evil", "https://evil", "/%zz", ""}) {
      assertTrue(
          CentralSignInCookie.parse("1." + TSID + "." + STATE + "." + VERIFIER + "." + b64(next))
              .isEmpty(),
          next);
    }
  }

  @Test
  void nameCarriesTheHostPrefixOnlyWhenSecure() {
    assertEquals("__Host-central_signin", CentralSignInCookie.name(true));
    assertEquals("central_signin", CentralSignInCookie.name(false));
  }
}

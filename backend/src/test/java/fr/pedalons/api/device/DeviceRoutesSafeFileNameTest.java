package fr.pedalons.api.device;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;

/**
 * The file name of a device download comes from a path parameter the caller sent: a quote would end
 * the header's {@code filename} early (docs/LEDGER_*.md SEC-22, audit L13, API-313).
 */
class DeviceRoutesSafeFileNameTest {

  @Test
  void anOrdinarySlugIsKept() {
    assertEquals("boucle-de-l_ouest.v2", DeviceRoutesResource.safeFileName("boucle-de-l_ouest.v2"));
  }

  @Test
  void quotesAndHeaderBreakersAreReplaced() {
    assertEquals(
        "a___filename__x__Set-Cookie__y_.._z",
        DeviceRoutesResource.safeFileName("a\"; filename=\"x\r\nSet-Cookie: y/../z"));
  }
}

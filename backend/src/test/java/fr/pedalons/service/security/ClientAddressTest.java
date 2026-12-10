package fr.pedalons.service.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;

import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.Test;

/** The address a visitor's feedback is counted under (docs/LEDGER_*.md ISSUE-5). */
class ClientAddressTest {

  private static String key(@Nullable String forwardedFor) {
    return ClientAddress.counterKey(forwardedFor, "127.0.0.1");
  }

  @Test
  void theClientIsTheSecondHopFromTheRight() {
    String client = key("203.0.113.7");
    assertEquals(client, key("203.0.113.7, 10.0.0.2"));
    assertEquals(client, key("198.51.100.1, 203.0.113.7, 10.0.0.2"), "a made-up first hop");
    assertNotEquals(client, key("203.0.113.8, 10.0.0.2"));
  }

  @Test
  void withoutTheHeader_itIsTheConnection() {
    assertEquals(key("127.0.0.1"), key(null));
  }

  @Test
  void anIpv6IsCountedByItsSlash64() {
    assertEquals(key("2001:db8:1:2::1"), key("2001:db8:1:2:ffff::9"));
    assertNotEquals(key("2001:db8:1:2::1"), key("2001:db8:1:3::1"));
  }

  @Test
  void theSameAddressWrittenOtherwise_isTheSame() {
    assertEquals(key("203.0.113.7"), key("203.0.113.7:54321"));
    assertEquals(key("203.0.113.7"), key("::ffff:203.0.113.7"));
    assertEquals(key("2001:db8::1"), key("[2001:db8::1]:443"));
  }

  @Test
  void whatCannotBeRead_sharesOneCounter() {
    assertEquals(ClientAddress.UNKNOWN, key("example.com"));
    assertEquals(ClientAddress.UNKNOWN, key(""));
    assertEquals(ClientAddress.UNKNOWN, ClientAddress.counterKey(null, null));
  }
}

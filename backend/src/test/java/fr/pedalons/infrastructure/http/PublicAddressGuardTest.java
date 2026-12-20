package fr.pedalons.infrastructure.http;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.infrastructure.http.PublicAddressGuard.ForbiddenTargetException;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

/** The addresses an outgoing request must never reach (docs/LEDGER_*.md NOTIF-3, API-306). */
class PublicAddressGuardTest {

  private static final URI TARGET = URI.create("https://client.example.org/doc");

  private static InetAddress ip(String literal) {
    try {
      return InetAddress.getByName(literal);
    } catch (IOException e) {
      throw new IllegalStateException(e);
    }
  }

  @Test
  void nonPublicAddresses_areInternal() {
    for (String literal :
        List.of(
            "127.0.0.1",
            "::1",
            "10.1.2.3",
            "172.16.0.1",
            "172.31.255.255",
            "192.168.1.1",
            "169.254.169.254",
            "100.64.0.1",
            "0.0.0.0",
            "0.1.2.3",
            "fc00::1",
            "fd00:ec2::254",
            "fe80::1",
            "::ffff:127.0.0.1",
            "64:ff9b::7f00:1",
            "2002:7f00:1::",
            "192.0.0.8",
            "198.18.0.1",
            "198.19.255.255",
            "240.0.0.1",
            "255.255.255.255",
            "224.0.0.1")) {
      assertTrue(PublicAddressGuard.isInternal(ip(literal)), literal);
    }
  }

  @Test
  void publicAddresses_areNot() {
    for (String literal :
        List.of(
            "93.184.216.34",
            "8.8.8.8",
            "172.32.0.1",
            "198.20.0.1",
            "100.63.255.255",
            "2606:4700:4700::1111",
            "64:ff9b::808:808")) {
      assertFalse(PublicAddressGuard.isInternal(ip(literal)), literal);
    }
  }

  @Test
  void aNameResolvingToPublicAndPrivate_isRefused() {
    assertThrows(
        ForbiddenTargetException.class,
        () ->
            PublicAddressGuard.checkTarget(
                TARGET, false, host -> new InetAddress[] {ip("93.184.216.34"), ip("10.0.0.1")}));
  }

  @Test
  void theCheckedAddress_isTheOneReturned_andTheNameIsResolvedOnce() throws Exception {
    AtomicInteger calls = new AtomicInteger();
    InetAddress address =
        PublicAddressGuard.checkTarget(
            TARGET,
            false,
            host ->
                new InetAddress[] {
                  calls.getAndIncrement() == 0 ? ip("93.184.216.34") : ip("127.0.0.1")
                });
    assertEquals("93.184.216.34", address.getHostAddress());
    assertEquals(1, calls.get());
  }

  @Test
  void onlyHttps_unlessPrivateIsAllowed() throws Exception {
    URI http = URI.create("http://client.example.org/doc");
    assertThrows(
        ForbiddenTargetException.class,
        () -> PublicAddressGuard.checkTarget(http, false, h -> new InetAddress[] {ip("8.8.8.8")}));
    assertEquals(
        "127.0.0.1",
        PublicAddressGuard.checkTarget(http, true, h -> new InetAddress[] {ip("127.0.0.1")})
            .getHostAddress());
  }

  @Test
  void isAcceptable_readsTheFormOfTheUrl() {
    assertTrue(PublicAddressGuard.isAcceptable(URI.create("https://example.org/hook")));
    assertFalse(PublicAddressGuard.isAcceptable(URI.create("http://example.org/hook")));
    assertFalse(PublicAddressGuard.isAcceptable(URI.create("https://localhost/hook")));
    assertFalse(PublicAddressGuard.isAcceptable(URI.create("https://[::ffff:7f00:1]/hook")));
    assertFalse(PublicAddressGuard.isAcceptable(URI.create("https://user:pw@example.org/hook")));
  }
}

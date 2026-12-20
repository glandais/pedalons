package fr.pedalons.infrastructure.http;

import java.net.Inet4Address;
import java.net.Inet6Address;
import java.net.InetAddress;
import java.net.URI;
import java.net.UnknownHostException;
import java.util.Locale;

/**
 * What every outgoing request to an address a person typed in goes through (webhooks, docs/LEDGER_*.md
 * NOTIF-3; client metadata documents, API-306): the host is resolved once, and refused if <em>any</em>
 * of its addresses is not a public one. The address returned is the one to call, so a name that
 * answers a public address to the check and an internal one a moment later gains nothing.
 */
public final class PublicAddressGuard {

  private PublicAddressGuard() {}

  /** Thrown for a URL that must not be called at all, never retried. */
  public static class ForbiddenTargetException extends Exception {
    private static final long serialVersionUID = 1L;

    public ForbiddenTargetException(String message) {
      super(message);
    }
  }

  /** How a name is resolved; tests stand in for the DNS. */
  @FunctionalInterface
  public interface Resolver {
    InetAddress[] resolve(String host) throws UnknownHostException;
  }

  /**
   * The syntactic half of the check, cheap enough to run when the URL is saved: https, a host, no
   * credentials in the URL, and no literal local address or {@code localhost}.
   */
  public static boolean isAcceptable(URI url) {
    if (!"https".equalsIgnoreCase(url.getScheme())
        || url.getHost() == null
        || url.getRawUserInfo() != null) {
      return false;
    }
    String host = url.getHost().toLowerCase(Locale.ROOT);
    if (host.equals("localhost") || host.endsWith(".localhost") || host.endsWith(".local")) {
      return false;
    }
    if (isIpLiteral(host)) {
      try {
        return !isInternal(InetAddress.getByName(host));
      } catch (UnknownHostException e) {
        return false;
      }
    }
    return true;
  }

  /** The address to connect to, every address of the host having been checked. */
  public static InetAddress checkTarget(URI url, boolean allowPrivate, Resolver resolver)
      throws ForbiddenTargetException {
    if (!"https".equalsIgnoreCase(url.getScheme()) && !allowPrivate) {
      throw new ForbiddenTargetException("Only https is allowed");
    }
    if (url.getHost() == null) {
      throw new ForbiddenTargetException("No host");
    }
    InetAddress[] addresses;
    try {
      addresses = resolver.resolve(url.getHost());
    } catch (UnknownHostException e) {
      throw new ForbiddenTargetException("Unknown host " + url.getHost());
    }
    if (addresses.length == 0) {
      throw new ForbiddenTargetException("Unknown host " + url.getHost());
    }
    for (InetAddress address : addresses) {
      if (!allowPrivate && isInternal(address)) {
        throw new ForbiddenTargetException("Host resolves to a non-public address");
      }
    }
    return addresses[0];
  }

  public static boolean isInternal(InetAddress address) {
    if (address.isAnyLocalAddress()
        || address.isLoopbackAddress()
        || address.isLinkLocalAddress()
        || address.isSiteLocalAddress()
        || address.isMulticastAddress()) {
      return true;
    }
    byte[] bytes = address.getAddress();
    if (address instanceof Inet4Address || bytes.length == 4) {
      return isInternalV4(bytes[0] & 0xff, bytes[1] & 0xff, bytes[2] & 0xff, bytes[3] & 0xff);
    }
    if (address instanceof Inet6Address) {
      // fc00::/7, unique local: the IPv6 private range, which isSiteLocalAddress (fec0::/10)
      // misses.
      if ((bytes[0] & 0xfe) == 0xfc) {
        return true;
      }
      // ::ffff:a.b.c.d (IPv4-mapped), in case the JDK did not already return an Inet4Address.
      if (isPrefixZero(bytes, 10) && (bytes[10] & 0xff) == 0xff && (bytes[11] & 0xff) == 0xff) {
        return isInternalV4(bytes[12] & 0xff, bytes[13] & 0xff, bytes[14] & 0xff, bytes[15] & 0xff);
      }
      // 64:ff9b::/96 (NAT64): the IPv4 address it carries is the one reached.
      if ((bytes[0] & 0xff) == 0x00
          && (bytes[1] & 0xff) == 0x64
          && (bytes[2] & 0xff) == 0xff
          && (bytes[3] & 0xff) == 0x9b
          && isZeroRange(bytes, 4, 12)) {
        return isInternalV4(bytes[12] & 0xff, bytes[13] & 0xff, bytes[14] & 0xff, bytes[15] & 0xff);
      }
      // 2002::/16 (6to4): the IPv4 address is in bytes 2 to 5.
      if ((bytes[0] & 0xff) == 0x20 && (bytes[1] & 0xff) == 0x02) {
        return isInternalV4(bytes[2] & 0xff, bytes[3] & 0xff, bytes[4] & 0xff, bytes[5] & 0xff);
      }
    }
    return false;
  }

  private static boolean isPrefixZero(byte[] bytes, int length) {
    return isZeroRange(bytes, 0, length);
  }

  private static boolean isZeroRange(byte[] bytes, int from, int to) {
    for (int i = from; i < to; i++) {
      if (bytes[i] != 0) {
        return false;
      }
    }
    return true;
  }

  private static boolean isInternalV4(int a, int b, int c, int d) {
    return a == 0 // 0.0.0.0/8
        || a == 10
        || a == 127
        || (a == 100 && b >= 64 && b <= 127) // carrier-grade NAT
        || (a == 169 && b == 254)
        || (a == 172 && b >= 16 && b <= 31)
        || (a == 192 && b == 0 && c == 0) // 192.0.0.0/24
        || (a == 192 && b == 168)
        || (a == 198 && (b == 18 || b == 19)) // 198.18.0.0/15
        || a >= 224; // multicast, reserved 240/4 and the broadcast address
  }

  private static boolean isIpLiteral(String host) {
    return host.startsWith("[") || host.contains(":") || host.matches("[0-9.]+");
  }
}

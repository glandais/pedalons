package fr.pedalons.service.security;

import io.netty.util.NetUtil;
import io.vertx.ext.web.RoutingContext;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Arrays;
import java.util.HexFormat;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Where a request comes from, reduced to what a rate limit counts by. Never log it, never store it:
 * an address is personal data.
 *
 * <p>The client is the one the proxy's own rate limit sees ({@code ipStrategy.depth=1},
 * docs/LEDGER_*.md SEC-28): the last hop traefik <em>received</em>. Traefik then appends its peer,
 * so from here it is the <strong>second hop from the right</strong> of {@code X-Forwarded-For}, or
 * the only one. Never the first: a caller writes whatever it likes on the left of the header, and
 * counting from the right survives a front proxy that would append instead of replacing.
 */
@ApplicationScoped
public class ClientAddress {

  private static final String FORWARDED_FOR = "X-Forwarded-For";

  /** One shared counter for what cannot be read: a limit, rather than an open door. */
  static final String UNKNOWN = "unknown";

  @Inject RoutingContext routingContext;

  /** The key the current request's client is counted under. */
  public String counterKey() {
    var request = routingContext.request();
    List<String> headers = request.headers().getAll(FORWARDED_FOR);
    // Without the header, proxy-address-forwarding leaves the address of the connection.
    @Nullable String remote =
        request.remoteAddress() == null ? null : request.remoteAddress().hostAddress();
    return counterKey(headers.isEmpty() ? null : String.join(",", headers), remote);
  }

  static String counterKey(@Nullable String forwardedFor, @Nullable String remote) {
    List<String> hops =
        forwardedFor == null
            ? List.of()
            : Arrays.stream(forwardedFor.split(",")).map(String::trim).toList();
    String hop =
        hops.isEmpty() ? remote : hops.size() == 1 ? hops.getFirst() : hops.get(hops.size() - 2);
    byte @Nullable [] address = hop == null ? null : parse(hop);
    if (address == null) {
      return UNKNOWN;
    }
    // A subscriber is given a whole IPv6 /64: a limit by address would not stop them.
    byte[] counted = address.length == 16 ? Arrays.copyOf(address, 8) : address;
    return (address.length == 16 ? "6:" : "4:") + HexFormat.of().formatHex(counted);
  }

  /** No name is ever resolved: only a literal address is read. */
  private static byte @Nullable [] parse(String hop) {
    String literal = hop;
    if (literal.startsWith("[")) {
      int end = literal.indexOf(']');
      literal = end < 0 ? literal : literal.substring(1, end);
    } else if (literal.indexOf(':') >= 0 && literal.indexOf(':') == literal.lastIndexOf(':')) {
      literal = literal.substring(0, literal.indexOf(':')); // 192.0.2.1:54321
    }
    byte[] bytes = NetUtil.createByteArrayFromIpAddressString(literal);
    if (bytes == null) {
      return null;
    }
    try {
      // An IPv4 mapped into an IPv6 (::ffff:192.0.2.1) is that IPv4.
      return InetAddress.getByAddress(bytes).getAddress();
    } catch (UnknownHostException e) {
      return null;
    }
  }
}

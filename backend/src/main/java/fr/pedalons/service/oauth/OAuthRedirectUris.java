package fr.pedalons.service.oauth;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.OAuthRedirectKind;
import java.net.InetAddress;
import java.net.URI;
import java.net.URISyntaxException;
import java.net.UnknownHostException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The rules for an application's return addresses (docs/LEDGER_*.md API-201, RFC 8252): what may be
 * registered, how it is normalized once at registration, and how a presented {@code redirect_uri}
 * is compared at authorization — exactly, octet for octet, except the port of a loopback address.
 */
public final class OAuthRedirectUris {

  /** What an address registers as: the stored form and its kind. */
  public record Normalized(String uri, OAuthRedirectKind kind) {}

  public static final int MAX_LENGTH = 2000;

  /**
   * Schemes a browser runs or reads locally instead of navigating to: the site assigns the returned
   * URL to {@code window.location}, where {@code javascript:} would run in its origin.
   */
  private static final Set<String> FORBIDDEN_SCHEMES =
      Set.of("javascript", "data", "vbscript", "blob", "file", "about");

  /** Control and format characters (line breaks, bidi overrides, zero-width), and blanks. */
  private static final Pattern INVISIBLE = Pattern.compile("[\\p{Cc}\\p{Cf}]");

  private static final Pattern BLANK = Pattern.compile("[\\s\\p{Z}]");

  /** A reversed domain: at least one dot, no empty segment (RFC 8252 §7.1). */
  private static final Pattern PRIVATE_SCHEME =
      Pattern.compile("^[a-z][a-z0-9+-]*(\\.[a-z0-9+-]+)+$");

  /** The scheme's own namespace: the platform's apps. */
  private static final String OWN_NAMESPACE = "fr.pedalons";

  private static final Pattern LOOPBACK_WITH_PORT =
      Pattern.compile("^http://(127\\.0\\.0\\.1|\\[::1\\]|localhost):([0-9]{1,5})(?=[/?]|$)");

  private static final Pattern LOOPBACK_V4 = Pattern.compile("^127(\\.[0-9]{1,3}){3}$");

  private OAuthRedirectUris() {}

  /**
   * Whether the address is one a browser may be sent to and that reads as what it is: an absolute
   * URI without a fragment, no invisible character, no {@code user@} before the host, a scheme a
   * browser navigates to. The general form checked on every authorization request, before the
   * client is looked up.
   */
  public static boolean isUsable(String redirectUri) {
    if (INVISIBLE.matcher(redirectUri).find()) {
      return false;
    }
    URI uri;
    try {
      uri = new URI(redirectUri);
    } catch (URISyntaxException e) {
      return false;
    }
    String scheme = uri.getScheme();
    return scheme != null
        && uri.getRawFragment() == null
        && uri.getRawUserInfo() == null
        && !FORBIDDEN_SCHEMES.contains(scheme.toLowerCase(Locale.ROOT));
  }

  /** Validates and normalizes an address to register; any violation is {@code OAUTH_REDIRECT_URI_INVALID}. */
  public static Normalized normalize(String raw) {
    return normalize(raw, false);
  }

  /**
   * As {@link #normalize}, for an address read in a client's metadata document (docs/LEDGER_*.md
   * API-306): {@code http://localhost} is accepted too, as a loopback address. A declared
   * application never registers it.
   */
  public static Normalized normalizeForMetadataDocument(String raw) {
    return normalize(raw, true);
  }

  private static Normalized normalize(String raw, boolean allowLocalhost) {
    String s = raw == null ? "" : raw.trim();
    if (s.isEmpty() || s.length() > MAX_LENGTH) {
      throw invalid();
    }
    if (BLANK.matcher(s).find() || s.indexOf('#') >= 0 || !isUsable(s)) {
      throw invalid();
    }
    URI uri;
    try {
      uri = new URI(s);
    } catch (URISyntaxException e) {
      throw invalid();
    }
    String scheme = uri.getScheme().toLowerCase(Locale.ROOT);
    String rawPath = uri.getRawPath() == null ? "" : uri.getRawPath();
    String query = uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery();
    switch (scheme) {
      case "https" -> {
        String host = uri.getHost();
        if (host == null || host.isEmpty()) {
          throw invalid();
        }
        int port = uri.getPort();
        String portPart = port != -1 && port != 443 ? ":" + port : "";
        String stored = "https://" + host.toLowerCase(Locale.ROOT) + portPart + rawPath + query;
        // Same kind as kindOf reads back: an https address to this machine is a loopback one.
        return new Normalized(stored, kindOf(stored));
      }
      case "http" -> {
        String host = uri.getHost();
        if (host != null && allowLocalhost) {
          host = host.toLowerCase(Locale.ROOT);
        }
        if (host == null
            || !(host.equals("127.0.0.1")
                || host.equals("[::1]")
                || (allowLocalhost && host.equals("localhost")))) {
          throw invalid();
        }
        return new Normalized("http://" + host + rawPath + query, OAuthRedirectKind.LOOPBACK);
      }
      default -> {
        if (!PRIVATE_SCHEME.matcher(scheme).matches()
            || scheme.equals(OWN_NAMESPACE)
            || scheme.startsWith(OWN_NAMESPACE + ".")) {
          throw invalid();
        }
        return new Normalized(
            scheme + s.substring(uri.getScheme().length()), OAuthRedirectKind.PRIVATE_SCHEME);
      }
    }
  }

  /**
   * Normalizes every address, order kept. One to {@link OAuthClient#MAX_REDIRECT_URIS}; two equal
   * once normalized are refused.
   */
  public static List<String> normalizeAll(List<String> raws) {
    if (raws == null || raws.isEmpty() || raws.size() > OAuthClient.MAX_REDIRECT_URIS) {
      throw new BadRequestException(ErrorCode.VALIDATION);
    }
    List<String> out = new ArrayList<>(raws.size());
    Set<String> seen = new HashSet<>();
    for (String raw : raws) {
      String uri = normalize(raw).uri();
      if (!seen.add(uri)) {
        throw invalid();
      }
      out.add(uri);
    }
    return out;
  }

  /**
   * The registered address a presented {@code redirect_uri} is, and its kind. The presented string
   * is trimmed and {@link #isUsable} already; nothing else is normalized. Exception: a loopback
   * address may carry any port from 1 to 65535 (RFC 8252 §7.3), which is ignored in the comparison.
   */
  public static Optional<OAuthRedirectKind> match(List<String> registered, String presented) {
    String candidate = presented;
    Matcher m = LOOPBACK_WITH_PORT.matcher(presented);
    if (m.find()) {
      int port = Integer.parseInt(m.group(2));
      if (port < 1 || port > 65535) {
        return Optional.empty();
      }
      candidate = "http://" + m.group(1) + presented.substring(m.end());
    }
    return registered.contains(candidate) ? Optional.of(kindOf(candidate)) : Optional.empty();
  }

  /**
   * The kind of an address as stored. An {@code https} address whose host is this machine
   * ({@code localhost}, {@code *.localhost}, {@code 127.0.0.0/8}, {@code [::1]}) is {@code LOOPBACK}
   * too: any program of the device may listen on that port, which is the case RFC 8252 §8.6 keeps
   * from being approved without a screen (docs/LEDGER_*.md API-270). The comparison stays exact.
   */
  public static OAuthRedirectKind kindOf(String registered) {
    if (registered.startsWith("https://")) {
      return isLocalHost(hostOf(registered)) ? OAuthRedirectKind.LOOPBACK : OAuthRedirectKind.HTTPS;
    }
    if (registered.startsWith("http://")) {
      return OAuthRedirectKind.LOOPBACK;
    }
    return OAuthRedirectKind.PRIVATE_SCHEME;
  }

  /**
   * The host an http or https address leads to, in lower case; null for a private scheme or an
   * address with no host (what the consent screen names as where the code goes).
   */
  public static @org.jspecify.annotations.Nullable String redirectHostOf(String address) {
    if (!address.startsWith("https://") && !address.startsWith("http://")) {
      return null;
    }
    String host = hostOf(address);
    return host.isEmpty() ? null : host;
  }

  private static String hostOf(String httpsAddress) {
    try {
      String host = new URI(httpsAddress).getHost();
      return host == null ? "" : host.toLowerCase(Locale.ROOT);
    } catch (URISyntaxException e) {
      return "";
    }
  }

  private static boolean isLocalHost(String rawHost) {
    // A trailing dot names the same host ("localhost.").
    String host = rawHost.endsWith(".") ? rawHost.substring(0, rawHost.length() - 1) : rawHost;
    if (host.startsWith("[") && host.endsWith("]")) {
      // An IPv6 literal in any spelling (long form, IPv4-mapped): parsed, never resolved. Anything
      // that is not a literal is treated as local, the safe side.
      String literal = host.substring(1, host.length() - 1);
      if (!literal.matches("[0-9a-fA-F:.]+")) {
        return true;
      }
      try {
        InetAddress a = InetAddress.getByName(literal);
        return a.isLoopbackAddress() || a.isAnyLocalAddress();
      } catch (UnknownHostException | RuntimeException e) {
        return true;
      }
    }
    return host.equals("localhost")
        || host.equals("0.0.0.0")
        || host.endsWith(".localhost")
        || host.equals("[::1]")
        || LOOPBACK_V4.matcher(host).matches();
  }

  private static BadRequestException invalid() {
    return new BadRequestException(ErrorCode.OAUTH_REDIRECT_URI_INVALID);
  }
}

package fr.pedalons.service.auth;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;
import java.util.Optional;

/**
 * The origin a central sign-in sends the browser back to on an alias (docs/LEDGER_*.md API-269).
 * {@code DomainAlias.baseUrl} is free text typed by the platform admin: a code must only ever go to
 * the alias's own host, so a base URL that does not name exactly that host yields nothing.
 */
public final class AliasUrls {

  public static final String CALLBACK_PATH = "/api/auth/central/callback";

  private AliasUrls() {}

  /** The alias's origin, if its base URL names exactly its hostname; empty for any other form. */
  public static Optional<String> origin(String hostname, String baseUrl) {
    URI uri;
    try {
      uri = new URI(baseUrl.trim());
    } catch (URISyntaxException e) {
      return Optional.empty();
    }
    String scheme = uri.getScheme();
    String host = uri.getHost();
    if (scheme == null || host == null || uri.getRawUserInfo() != null) {
      return Optional.empty();
    }
    scheme = scheme.toLowerCase(Locale.ROOT);
    host = host.toLowerCase(Locale.ROOT);
    boolean local = host.equals("localhost") || host.endsWith(".localhost");
    if (!(scheme.equals("https") || (scheme.equals("http") && local))) {
      return Optional.empty();
    }
    if (!host.equals(hostname.toLowerCase(Locale.ROOT))) {
      return Optional.empty();
    }
    String path = uri.getRawPath();
    if ((path != null && !path.isEmpty() && !path.equals("/"))
        || uri.getRawQuery() != null
        || uri.getRawFragment() != null) {
      return Optional.empty();
    }
    int port = uri.getPort();
    int defaultPort = scheme.equals("https") ? 443 : 80;
    String authority = (port == -1 || port == defaultPort) ? host : host + ":" + port;
    return Optional.of(scheme + "://" + authority);
  }

  /** The origin plus {@link #CALLBACK_PATH}. */
  public static Optional<String> callback(String hostname, String baseUrl) {
    return origin(hostname, baseUrl).map(o -> o + CALLBACK_PATH);
  }
}

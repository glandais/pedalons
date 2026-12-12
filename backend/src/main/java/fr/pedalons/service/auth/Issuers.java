package fr.pedalons.service.auth;

import fr.pedalons.domain.platform.Domain;
import java.net.URI;
import java.net.URISyntaxException;
import java.util.Locale;

/**
 * The issuer of a domain's tokens: its base URL, normalised. One function for the access token, the
 * {@code id_token}, the discovery documents and the verification (docs/LEDGER_*.md API-268).
 */
public final class Issuers {

  /** The issuer of the tokens issued before API-268, which are still accepted. */
  public static final String LEGACY = "pedalons";

  private Issuers() {}

  /**
   * The base URL of the domain with its scheme and host in lower case, its explicit port, its path
   * without the final slash, and neither query nor fragment. Always the parent domain, never an
   * alias's URL.
   */
  public static String of(Domain domain) {
    String baseUrl = domain.getBaseUrl().trim();
    try {
      URI uri = new URI(baseUrl);
      String scheme = uri.getScheme();
      String host = uri.getHost();
      if (scheme == null || host == null) {
        throw new IllegalStateException(
            "Domain " + domain.getDomain() + " has no usable base URL: " + baseUrl);
      }
      StringBuilder issuer =
          new StringBuilder(scheme.toLowerCase(Locale.ROOT))
              .append("://")
              .append(host.toLowerCase(Locale.ROOT));
      if (uri.getPort() >= 0) {
        issuer.append(':').append(uri.getPort());
      }
      String path = uri.getRawPath();
      if (path != null) {
        int end = path.length();
        while (end > 0 && path.charAt(end - 1) == '/') {
          end--;
        }
        issuer.append(path, 0, end);
      }
      return issuer.toString();
    } catch (URISyntaxException e) {
      throw new IllegalStateException(
          "Domain " + domain.getDomain() + " has an invalid base URL: " + baseUrl, e);
    }
  }

  /** The audience of the API's access tokens on {@code issuer}. */
  public static String apiAudience(String issuer) {
    return issuer + "/api";
  }
}

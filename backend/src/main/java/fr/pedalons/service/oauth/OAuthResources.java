package fr.pedalons.service.oauth;

import fr.pedalons.service.security.annotation.Public;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import java.net.URI;
import java.util.List;
import java.util.Optional;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * The resources (RFC 8707) an application may name with the {@code resource} parameter, set by
 * {@code pedalons.oauth.resources} ({@code PEDALONS_OAUTH_RESOURCES}, comma separated, empty by
 * default — docs/LEDGER_*.md API-305). Each is the URL of a resource server, an MCP server first:
 * the access token's {@code aud} then names the API and that resource. Empty, the feature is off
 * and any {@code resource} is {@code invalid_target}.
 *
 * <p>A value is compared as a string, exactly: no normalisation, so that what the server vouches
 * for is what the setting says.
 */
@ApplicationScoped
public class OAuthResources {

  static final int MAX_LENGTH = 300;

  @ConfigProperty(name = "pedalons.oauth.resources")
  Optional<List<String>> configured;

  private volatile List<String> resources = List.of();

  /** The resource asked for is not one this server knows, or more than one was asked. */
  public static final class InvalidTargetException extends RuntimeException {
    private static final long serialVersionUID = 1L;
  }

  @PostConstruct
  void init() {
    List<String> values =
        configured.orElse(List.of()).stream().map(String::strip).filter(v -> !v.isEmpty()).toList();
    // Refused at startup: during a start-first deployment the previous version stays in service.
    values.forEach(OAuthResources::requireValid);
    resources = values;
  }

  private static void requireValid(String value) {
    URI uri;
    try {
      uri = new URI(value);
    } catch (Exception e) {
      throw new IllegalStateException("pedalons.oauth.resources: not a URI: " + value, e);
    }
    String host = uri.getHost();
    boolean local = "localhost".equals(host) || "127.0.0.1".equals(host);
    boolean schemeOk = "https".equals(uri.getScheme()) || ("http".equals(uri.getScheme()) && local);
    if (!uri.isAbsolute()
        || !schemeOk
        || host == null
        || uri.getRawFragment() != null
        || uri.getRawUserInfo() != null
        || value.length() > MAX_LENGTH) {
      throw new IllegalStateException(
          "pedalons.oauth.resources: must be an absolute https URL, without fragment or userinfo,"
              + " of at most "
              + MAX_LENGTH
              + " characters: "
              + value);
    }
  }

  public boolean isEnabled() {
    return !resources.isEmpty();
  }

  public boolean isKnown(String resource) {
    return resources.contains(resource);
  }

  /**
   * The single resource of a request: null when none was sent. {@code @Public}: the token endpoint
   * calls it anonymously, and it only reads the setting.
   *
   * @throws InvalidTargetException more than one value, an unknown one, or the feature is off
   */
  @Public
  public @Nullable String select(@Nullable List<String> presented) {
    if (presented == null || presented.isEmpty()) {
      return null;
    }
    if (presented.size() > 1 || !isKnown(presented.get(0))) {
      throw new InvalidTargetException();
    }
    return presented.get(0);
  }

  /** For tests: replaces the setting without restarting Quarkus. */
  public void setForTest(List<String> values) {
    values.forEach(OAuthResources::requireValid);
    resources = List.copyOf(values);
  }
}

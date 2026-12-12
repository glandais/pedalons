package fr.pedalons.service.oauth;

import java.util.ArrayList;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * The scopes of OpenID Connect that the authorization server knows (docs/LEDGER_*.md API-268).
 * Nothing filters the data by scope yet: they only decide whether the exchange returns an {@code
 * id_token}.
 */
public final class OAuthScopes {

  public static final String OPENID = "openid";

  /** In the order the server writes them back. */
  public static final List<String> SUPPORTED = List.of(OPENID, "profile", "email");

  private OAuthScopes() {}

  /**
   * The requested scopes the server knows, in its own order and without duplicates, space-separated;
   * {@code null} when none. An unknown scope is ignored, not refused.
   */
  public static @Nullable String grant(@Nullable String requested) {
    if (requested == null || requested.isBlank()) {
      return null;
    }
    List<String> asked = List.of(requested.trim().split("\\s+"));
    List<String> granted = new ArrayList<>();
    for (String scope : SUPPORTED) {
      if (asked.contains(scope)) {
        granted.add(scope);
      }
    }
    return granted.isEmpty() ? null : String.join(" ", granted);
  }

  /** Whether the space-separated {@code scope} includes {@code openid}. */
  public static boolean hasOpenId(@Nullable String scope) {
    return scope != null && List.of(scope.split(" ")).contains(OPENID);
  }
}

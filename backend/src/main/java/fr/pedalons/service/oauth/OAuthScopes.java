package fr.pedalons.service.oauth;

import fr.pedalons.enums.OAuthScope;
import java.util.Arrays;
import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import org.jspecify.annotations.Nullable;

/**
 * The scopes of the authorization server: reading a request's {@code scope}, closing it under the
 * ladder of the data scopes, and writing a set back (docs/LEDGER_*.md API-270). Static and pure.
 *
 * <p>The ladder {@code read < participate < content < team_admin} is applied here, at the grant:
 * the set shown, stored and written in the token is already closed, and the filter that checks an
 * operation only tests membership.
 */
public final class OAuthScopes {

  /** The protocol value of {@link OAuthScope#OPENID}. */
  public static final String OPENID = OAuthScope.OPENID.protocolValue();

  /** The protocol values, in the canonical order, as the discovery document lists them. */
  public static final List<String> SUPPORTED_PROTOCOL =
      Arrays.stream(OAuthScope.values()).map(OAuthScope::protocolValue).toList();

  /** The ladder of the data scopes, lowest first. */
  private static final List<OAuthScope> LADDER =
      List.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT, OAuthScope.TEAM_ADMIN);

  private OAuthScopes() {}

  /**
   * The closed set a request's {@code scope} asks for: values separated by spaces, each exactly one
   * of the protocol values (case sensitive), repeats allowed. Empty for an absent, blank or invalid
   * parameter — the caller answers {@code OAUTH_SCOPE_INVALID}.
   */
  public static Optional<EnumSet<OAuthScope>> parse(@Nullable String requested) {
    if (requested == null || requested.isBlank()) {
      return Optional.empty();
    }
    EnumSet<OAuthScope> asked = EnumSet.noneOf(OAuthScope.class);
    for (String token : requested.strip().split(" +")) {
      Optional<OAuthScope> scope = OAuthScope.ofProtocol(token);
      if (scope.isEmpty()) {
        return Optional.empty();
      }
      asked.add(scope.get());
    }
    return Optional.of(close(asked));
  }

  /** The scopes with the lower rungs of the ladder they imply. */
  public static EnumSet<OAuthScope> close(Set<OAuthScope> scopes) {
    EnumSet<OAuthScope> closed =
        scopes.isEmpty() ? EnumSet.noneOf(OAuthScope.class) : EnumSet.copyOf(scopes);
    int top = -1;
    for (int i = 0; i < LADDER.size(); i++) {
      if (scopes.contains(LADDER.get(i))) {
        top = i;
      }
    }
    for (int i = 0; i <= top; i++) {
      closed.add(LADDER.get(i));
    }
    return closed;
  }

  /** The protocol values in the canonical order, space separated: at most 56 characters. */
  public static String format(Set<OAuthScope> scopes) {
    return OAuthScope.format(scopes);
  }

  /**
   * Reads a stored column. Only the SQL {@code NULL} means every scope (a session opened before the
   * scopes existed, or by the previous release during an update); an empty string, or one without a
   * known value, is the empty set — never « everything ». Unknown values are ignored.
   */
  public static Set<OAuthScope> parseStored(@Nullable String stored) {
    if (stored == null) {
      return OAuthScope.ALL;
    }
    EnumSet<OAuthScope> scopes = EnumSet.noneOf(OAuthScope.class);
    for (String token : stored.strip().split(" +")) {
      OAuthScope.ofProtocol(token).ifPresent(scopes::add);
    }
    return Set.copyOf(scopes);
  }

  public static boolean hasOpenId(Set<OAuthScope> scopes) {
    return scopes.contains(OAuthScope.OPENID);
  }
}

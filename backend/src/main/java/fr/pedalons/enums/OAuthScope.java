package fr.pedalons.enums;

import java.util.Arrays;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * What an external application may ask a member for (docs/LEDGER_*.md API-270). The four data
 * scopes form a ladder (read, participate, content, team_admin) that the authorization applies when
 * it grants, never when it checks; the three identity scopes stand alone. The protocol writes them
 * in lower case and is case sensitive (RFC 6749 §3.3): {@link #protocolValue()}.
 */
public enum OAuthScope {
  /** The id_token at the exchange and the {@code sub} claim of userinfo. */
  OPENID("openid"),
  /** The profile claims of userinfo, and reading and changing one's own profile. */
  PROFILE("profile"),
  /** The e-mail address, read only. */
  EMAIL("email"),
  /** Read what the member can read. */
  READ("read"),
  /** Act as a member. */
  PARTICIPATE("participate"),
  /** Act as an organizer, and the route tools. */
  CONTENT("content"),
  /** Administer a team. */
  TEAM_ADMIN("team_admin");

  /** Every scope, in the canonical order. */
  public static final Set<OAuthScope> ALL = Set.copyOf(Arrays.asList(values()));

  private final String protocolValue;

  OAuthScope(String protocolValue) {
    this.protocolValue = protocolValue;
  }

  /** The value the protocol carries: lower case. */
  public String protocolValue() {
    return protocolValue;
  }

  /** The scope a protocol value names, exactly (case sensitive); empty for anything else. */
  public static Optional<OAuthScope> ofProtocol(String value) {
    return Arrays.stream(values()).filter(s -> s.protocolValue.equals(value)).findFirst();
  }

  /** The protocol values of these scopes, space separated, in the canonical order. */
  public static String format(Set<OAuthScope> scopes) {
    return Arrays.stream(values())
        .filter(scopes::contains)
        .map(OAuthScope::protocolValue)
        .collect(Collectors.joining(" "));
  }
}

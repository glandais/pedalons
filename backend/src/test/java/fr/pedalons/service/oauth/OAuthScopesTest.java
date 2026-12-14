package fr.pedalons.service.oauth;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.enums.OAuthScope;
import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

/** docs/LEDGER_*.md API-270: reading, closing and writing the scopes of an authorization. */
class OAuthScopesTest {

  private static Set<OAuthScope> parsed(String requested) {
    return OAuthScopes.parse(requested).orElseThrow();
  }

  @ParameterizedTest
  @NullAndEmptySource
  @ValueSource(strings = {" ", "   ", "\t"})
  void parse_anAbsentEmptyOrBlankScopeIsInvalid(String requested) {
    assertEquals(Optional.empty(), OAuthScopes.parse(requested));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "READ",
        "Read",
        "read,content",
        "openid unknown",
        "unknown",
        "read;content",
        "openid​email"
      })
  void parse_aValueThatIsNotExactlyAProtocolValueIsInvalid(String requested) {
    assertEquals(Optional.empty(), OAuthScopes.parse(requested));
  }

  @Test
  void parse_repeatsAndExtraSpacesAreAdmitted() {
    assertEquals(
        EnumSet.of(OAuthScope.OPENID, OAuthScope.EMAIL), parsed("  openid   email openid "));
  }

  @Test
  void parse_closesTheLadder_andNothingElse() {
    assertEquals(EnumSet.of(OAuthScope.READ), parsed("read"));
    assertEquals(EnumSet.of(OAuthScope.READ, OAuthScope.PARTICIPATE), parsed("participate"));
    assertEquals(
        EnumSet.of(OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT), parsed("content"));
    assertEquals(
        EnumSet.of(
            OAuthScope.READ, OAuthScope.PARTICIPATE, OAuthScope.CONTENT, OAuthScope.TEAM_ADMIN),
        parsed("team_admin"));
    // The identity scopes stand alone: neither implied by the ladder nor implying it.
    assertEquals(EnumSet.of(OAuthScope.EMAIL), parsed("email"));
    assertEquals(EnumSet.of(OAuthScope.PROFILE), parsed("profile"));
    assertEquals(EnumSet.of(OAuthScope.OPENID), parsed("openid"));
    assertEquals(
        EnumSet.of(OAuthScope.OPENID, OAuthScope.READ, OAuthScope.PARTICIPATE),
        parsed("participate openid"));
  }

  @Test
  void format_writesTheCanonicalOrder_whateverTheOrderAsked() {
    assertEquals("openid read participate", OAuthScopes.format(parsed("participate openid")));
    assertEquals(
        "openid profile email read participate content team_admin",
        OAuthScopes.format(OAuthScope.ALL));
    assertEquals("", OAuthScopes.format(Set.of()));
  }

  @Test
  void format_ofEveryScopeFitsTheColumn() {
    assertTrue(OAuthScopes.format(OAuthScope.ALL).length() <= 56);
    assertTrue(OAuthScopes.format(OAuthScope.ALL).length() <= 100);
  }

  @Test
  void parseStored_onlyANullMeansEveryScope() {
    assertEquals(OAuthScope.ALL, OAuthScopes.parseStored(null));
    assertEquals(Set.of(), OAuthScopes.parseStored(""));
    assertEquals(Set.of(), OAuthScopes.parseStored("   "));
    assertEquals(Set.of(), OAuthScopes.parseStored("unknown"));
  }

  @Test
  void parseStored_unknownValuesAreIgnored_andNothingIsClosed() {
    assertEquals(
        Set.of(OAuthScope.OPENID, OAuthScope.EMAIL),
        OAuthScopes.parseStored("openid email unknown"));
    // Read as stored: the closure is the grant's job, not the reading's.
    assertEquals(Set.of(OAuthScope.CONTENT), OAuthScopes.parseStored("content"));
  }

  @Test
  void parseStored_roundTripsFormat() {
    Set<OAuthScope> scopes = parsed("openid email team_admin");
    assertEquals(scopes, OAuthScopes.parseStored(OAuthScopes.format(scopes)));
  }

  @Test
  void hasOpenId() {
    assertTrue(OAuthScopes.hasOpenId(parsed("openid read")));
    assertFalse(OAuthScopes.hasOpenId(parsed("read profile")));
  }

  @Test
  void supportedProtocolValues_areTheSevenInTheCanonicalOrder() {
    assertEquals(
        java.util.List.of(
            "openid", "profile", "email", "read", "participate", "content", "team_admin"),
        OAuthScopes.SUPPORTED_PROTOCOL);
  }
}

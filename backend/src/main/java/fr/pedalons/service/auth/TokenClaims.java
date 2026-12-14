package fr.pedalons.service.auth;

/**
 * The names the access token and the OpenID Connect tokens are made of (docs/LEDGER_*.md API-268).
 */
public final class TokenClaims {

  /** The session the token was issued for: revoking it ends the token at once. */
  public static final String SESSION = "sid";

  public static final String USER_ID = "userId";
  public static final String DOMAIN_ID = "domainId";

  /** What opened the session: {@code karoo}, {@code oauth:<id>}…; absent for the site and the app. */
  public static final String CLIENT = "client";

  public static final String CLIENT_ID = "client_id";

  /** The scopes of an application's session, space separated; information only (RFC 9068 §2.2.3). */
  public static final String SCOPE = "scope";

  public static final String EMAIL = "email";
  public static final String DISPLAY_NAME = "displayName";

  /** The {@code typ} header of an access token in its target form (RFC 9068). */
  public static final String ACCESS_TOKEN_TYPE = "at+jwt";

  /** The {@code client_id} of the site and the app. */
  public static final String FIRST_PARTY_CLIENT_ID = "pedalons";

  private TokenClaims() {}

  /**
   * Whether an external application may not take {@code clientId}: it would pass for the site, a
   * paired device or the API's audience ({@code https://…/api}).
   */
  public static boolean isReservedClientId(String clientId) {
    return FIRST_PARTY_CLIENT_ID.equalsIgnoreCase(clientId)
        || "karoo".equalsIgnoreCase(clientId)
        || "garmin".equalsIgnoreCase(clientId)
        || clientId.indexOf(':') >= 0
        || clientId.indexOf('/') >= 0;
  }
}

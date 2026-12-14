package fr.pedalons.service.auth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.oauth.OAuthScopes;
import io.smallrye.jwt.build.Jwt;
import io.smallrye.jwt.build.JwtClaimsBuilder;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * Signs the tokens of the backend with the key {@link JwtKeys} names (docs/LEDGER_*.md API-268).
 *
 * <p>An access token takes one of two forms. With {@code pedalons.auth.jwt.oidc-form} off, the
 * previous release's: issuer {@code pedalons}, the e-mail as subject, no audience, {@code sid} on
 * the tokens of a pairing or an application only. On, the target form (RFC 9068): the domain's URL
 * as issuer, the person's id as subject, the API as audience, {@code typ: at+jwt}, {@code
 * client_id}, and the session on every token. Always called inside a transaction: {@code
 * user.getDomain()} is lazy.
 */
@ApplicationScoped
public class TokenSigner {

  @Inject JwtKeys keys;

  @ConfigProperty(name = "pedalons.auth.jwt.oidc-form", defaultValue = "false")
  boolean oidcForm;

  public void setOidcFormForTest(boolean oidcForm) {
    this.oidcForm = oidcForm;
  }

  public boolean isOidcForm() {
    return oidcForm;
  }

  public String accessToken(User user, AuthSession session, Duration ttl) {
    String deviceClient = session.getDeviceClient();
    // An application's token is always of the OIDC form, whatever the setting: the previous form
    // puts the e-mail in sub and email and the name in displayName, and an application without the
    // email scope would read them in its own token (docs/LEDGER_*.md API-270).
    boolean application =
        deviceClient != null && deviceClient.startsWith(AuthSession.OAUTH_CLIENT_PREFIX);
    boolean oidc = oidcForm || application;
    JwtClaimsBuilder claims =
        Jwt.claims()
            .claim(TokenClaims.USER_ID, TsidUtils.toString(user.getId()))
            .claim(TokenClaims.DOMAIN_ID, TsidUtils.toString(user.getDomain().getId()))
            .groups("user")
            .expiresIn(ttl);
    if (!oidc) {
      claims
          .claim(TokenClaims.EMAIL, user.getEmail())
          .claim(TokenClaims.DISPLAY_NAME, user.getDisplayName());
    }
    if (deviceClient != null) {
      claims.claim(TokenClaims.CLIENT, deviceClient);
    }
    String sessionId = TsidUtils.toString(session.getId());
    if (oidc) {
      if (application) {
        claims.claim(
            TokenClaims.SCOPE, OAuthScopes.format(OAuthScopes.parseStored(session.getScope())));
      }
      String issuer = Issuers.of(user.getDomain());
      return claims
          .issuer(issuer)
          .subject(TsidUtils.toString(user.getId()))
          .audience(Issuers.apiAudience(issuer))
          .claim(TokenClaims.CLIENT_ID, clientIdOf(deviceClient))
          .claim(TokenClaims.SESSION, sessionId)
          .jws()
          .keyId(keys.signingKid())
          .type(TokenClaims.ACCESS_TOKEN_TYPE)
          .sign(keys.signingKey());
    }
    claims.issuer(Issuers.LEGACY).subject(user.getEmail());
    if (deviceClient != null) {
      claims.claim(TokenClaims.SESSION, sessionId);
    }
    return claims.jws().keyId(keys.signingKid()).sign(keys.signingKey());
  }

  static String clientIdOf(@Nullable String deviceClient) {
    if (deviceClient == null) {
      return TokenClaims.FIRST_PARTY_CLIENT_ID;
    }
    return deviceClient.startsWith(AuthSession.OAUTH_CLIENT_PREFIX)
        ? deviceClient.substring(AuthSession.OAUTH_CLIENT_PREFIX.length())
        : deviceClient;
  }

  /** Signs {@code claims} with the current key, under the header {@code typ} (an id_token's). */
  public String sign(JwtClaimsBuilder claims, String typ) {
    return claims.jws().keyId(keys.signingKid()).type(typ).sign(keys.signingKey());
  }
}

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
import org.jspecify.annotations.Nullable;

/**
 * Signs the tokens of the backend with the key {@link JwtKeys} names (docs/LEDGER_*.md API-268).
 *
 * <p>An access token has a single form (RFC 9068): the domain's URL as issuer, the person's id as
 * subject, the API as audience, {@code typ: at+jwt}, {@code client_id}, and the session on every
 * token; neither the address nor the name. The previous form ({@code iss: pedalons}, the e-mail as
 * subject) is no longer issued nor accepted (docs/LEDGER_*.md API-273). Always called inside a
 * transaction: {@code user.getDomain()} is lazy.
 */
@ApplicationScoped
public class TokenSigner {

  @Inject JwtKeys keys;

  public String accessToken(User user, AuthSession session, Duration ttl) {
    String deviceClient = session.getDeviceClient();
    JwtClaimsBuilder claims =
        Jwt.claims()
            .claim(TokenClaims.USER_ID, TsidUtils.toString(user.getId()))
            .claim(TokenClaims.DOMAIN_ID, TsidUtils.toString(user.getDomain().getId()))
            .groups("user")
            .expiresIn(ttl);
    if (deviceClient != null) {
      claims.claim(TokenClaims.CLIENT, deviceClient);
      if (deviceClient.startsWith(AuthSession.OAUTH_CLIENT_PREFIX)) {
        claims.claim(
            TokenClaims.SCOPE, OAuthScopes.format(OAuthScopes.parseStored(session.getScope())));
      }
    }
    String issuer = Issuers.of(user.getDomain());
    return claims
        .issuer(issuer)
        .subject(TsidUtils.toString(user.getId()))
        .audience(Issuers.apiAudience(issuer))
        .claim(TokenClaims.CLIENT_ID, clientIdOf(deviceClient))
        .claim(TokenClaims.SESSION, TsidUtils.toString(session.getId()))
        .jws()
        .keyId(keys.signingKid())
        .type(TokenClaims.ACCESS_TOKEN_TYPE)
        .sign(keys.signingKey());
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

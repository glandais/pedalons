package fr.pedalons.service.oauth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.TokenSigner;
import io.smallrye.jwt.build.Jwt;
import io.smallrye.jwt.build.JwtClaimsBuilder;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;
import org.jspecify.annotations.Nullable;

/**
 * Issues the OpenID Connect {@code id_token} (Core §2, §3.1.3.7) at the exchange of a code that
 * asked for {@code openid} — docs/LEDGER_*.md API-268.
 *
 * <p>It tells the application who signed in, nothing more: {@code iss}, {@code sub} (the person's
 * id), {@code aud} (the application's {@code client_id}), {@code nonce} and {@code at_hash}. It
 * carries no {@code userId}, {@code domainId}, {@code sid} or {@code groups} and its {@code aud} is
 * not the API's, so {@code AccessTokenVerifier} refuses it as a bearer. Always called inside a
 * transaction: {@code user.getDomain()} is lazy.
 */
@ApplicationScoped
public class IdTokenService {

  private static final Duration TTL = Duration.ofMinutes(15);

  /** The {@code typ} of an id_token: anything but the access token's. */
  private static final String TYPE = "JWT";

  @Inject TokenSigner tokenSigner;

  public String issue(User user, String clientId, @Nullable String nonce, String accessToken) {
    JwtClaimsBuilder claims =
        Jwt.claims()
            .issuer(Issuers.of(user.getDomain()))
            .subject(TsidUtils.toString(user.getId()))
            .audience(clientId)
            .expiresIn(TTL)
            .claim("at_hash", atHash(accessToken));
    if (nonce != null) {
      claims.claim("nonce", nonce);
    }
    return tokenSigner.sign(claims, TYPE);
  }

  /** The left half of SHA-256 of the access token, base64url without padding (Core §3.1.3.6). */
  static String atHash(String accessToken) {
    try {
      byte[] digest =
          MessageDigest.getInstance("SHA-256")
              .digest(accessToken.getBytes(StandardCharsets.US_ASCII));
      return Base64.getUrlEncoder()
          .withoutPadding()
          .encodeToString(Arrays.copyOf(digest, digest.length / 2));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }
}

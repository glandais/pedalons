package fr.pedalons.service.security;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.auth.TokenClaims;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import org.jose4j.jwa.AlgorithmConstraints;
import org.jose4j.jwa.AlgorithmConstraints.ConstraintType;
import org.jose4j.jws.AlgorithmIdentifiers;
import org.jose4j.jwt.JwtClaims;
import org.jose4j.jwt.consumer.JwtConsumer;
import org.jose4j.jwt.consumer.JwtConsumerBuilder;
import org.jose4j.jwt.consumer.JwtContext;
import org.jose4j.keys.resolvers.JwksVerificationKeyResolver;

/**
 * Decides whether a bearer token is an access token of this backend: the signature on one of the
 * keys {@link JwtKeys} knows, the expiry, then the form (docs/LEDGER_*.md API-268). What follows
 * from the database (the session, the domain, the issuer against the domain's URL) is checked by
 * {@link PedalonsQueryContext}.
 *
 * <p>One form is accepted ({@code typ: at+jwt}, the domain's URL as issuer, the API among the audiences, a
 * session); the previous release's ({@code iss: pedalons}, the e-mail as subject) is refused since
 * API-273, as is anything else, an {@code id_token} first: its {@code typ} is {@code JWT} with a URL
 * as issuer, and it has no {@code userId}.
 */
@ApplicationScoped
public class AccessTokenVerifier {

  /** The token is not an access token of this backend. */
  public static final class InvalidAccessTokenException extends Exception {
    public InvalidAccessTokenException(String message) {
      super(message);
    }

    public InvalidAccessTokenException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  /** What the token names. */
  public record VerifiedAccessToken(Long sessionId, Long userId, Long domainId, String issuer) {}

  @Inject JwtKeys keys;

  private JwtConsumer consumer;

  @PostConstruct
  void init() {
    JwksVerificationKeyResolver resolver = new JwksVerificationKeyResolver(keys.verificationJwks());
    consumer =
        new JwtConsumerBuilder()
            .setRequireExpirationTime()
            .setAllowedClockSkewInSeconds(60)
            .setSkipDefaultAudienceValidation()
            .setJwsAlgorithmConstraints(
                new AlgorithmConstraints(
                    ConstraintType.PERMIT, AlgorithmIdentifiers.RSA_USING_SHA256))
            .setVerificationKeyResolver(resolver)
            .build();
  }

  public JwtContext verify(String raw) throws InvalidAccessTokenException {
    JwtContext context;
    try {
      context = consumer.process(raw);
    } catch (Exception e) {
      throw new InvalidAccessTokenException("Invalid token: " + e.getMessage(), e);
    }
    try {
      check(context);
    } catch (InvalidAccessTokenException e) {
      throw e;
    } catch (Exception e) {
      throw new InvalidAccessTokenException("Malformed claims: " + e.getMessage(), e);
    }
    return context;
  }

  /** Never throws: empty for anything that is not a valid access token. */
  public Optional<VerifiedAccessToken> tryVerify(String raw) {
    try {
      JwtClaims claims = verify(raw).getJwtClaims();
      return Optional.of(
          new VerifiedAccessToken(
              TsidUtils.toLong(claims.getClaimValue(TokenClaims.SESSION, String.class)),
              TsidUtils.toLong(claims.getClaimValue(TokenClaims.USER_ID, String.class)),
              TsidUtils.toLong(claims.getClaimValue(TokenClaims.DOMAIN_ID, String.class)),
              claims.getIssuer()));
    } catch (Exception e) {
      return Optional.empty();
    }
  }

  private static void check(JwtContext context) throws Exception {
    JwtClaims claims = context.getJwtClaims();
    requireTsid(claims, TokenClaims.USER_ID);
    requireTsid(claims, TokenClaims.DOMAIN_ID);

    String typ = context.getJoseObjects().get(0).getHeader("typ");
    if (typ == null
        || !(typ.equalsIgnoreCase(TokenClaims.ACCESS_TOKEN_TYPE)
            || typ.equalsIgnoreCase("application/" + TokenClaims.ACCESS_TOKEN_TYPE))) {
      throw new InvalidAccessTokenException("Unexpected token type");
    }
    String issuer = claims.getIssuer();
    if (issuer == null || !(issuer.startsWith("https://") || issuer.startsWith("http://"))) {
      throw new InvalidAccessTokenException("The issuer is not a URL");
    }
    List<String> audience = claims.hasAudience() ? claims.getAudience() : List.of();
    // The API's own audience among at most two (docs/LEDGER_*.md API-305): the second, a resource
    // an application asked for, does not matter here, only this backend signs.
    if (!audience.contains(Issuers.apiAudience(issuer))
        || audience.size() > 2
        || new HashSet<>(audience).size() != audience.size()) {
      throw new InvalidAccessTokenException("The audience is not the API");
    }
    // Every access token names its session, the site's and the app's included (docs/LEDGER_*.md
    // API-273): DeviceSessionFilter checks them all.
    requireTsid(claims, TokenClaims.SESSION);
  }

  private static void requireTsid(JwtClaims claims, String name) throws Exception {
    String value = claims.getClaimValue(name, String.class);
    if (value == null || value.isBlank()) {
      throw new InvalidAccessTokenException("Missing claim " + name);
    }
    TsidUtils.toLong(value);
  }
}

package fr.pedalons.service.security;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.auth.TokenClaims;
import jakarta.annotation.PostConstruct;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.jose4j.jwa.AlgorithmConstraints;
import org.jose4j.jwa.AlgorithmConstraints.ConstraintType;
import org.jose4j.jws.AlgorithmIdentifiers;
import org.jose4j.jwt.JwtClaims;
import org.jose4j.jwt.consumer.JwtConsumer;
import org.jose4j.jwt.consumer.JwtConsumerBuilder;
import org.jose4j.jwt.consumer.JwtContext;
import org.jose4j.keys.resolvers.JwksVerificationKeyResolver;
import org.jspecify.annotations.Nullable;

/**
 * Decides whether a bearer token is an access token of this backend: the signature on one of the
 * keys {@link JwtKeys} knows, the expiry, then the form (docs/LEDGER_*.md API-268). What follows
 * from the database (the session, the domain, the issuer against the domain's URL) is checked by
 * {@link PedalonsQueryContext}.
 *
 * <p>Two forms are accepted: the target one ({@code typ: at+jwt}, the domain's URL as issuer, the
 * API as audience, a session) and the previous release's ({@code typ: JWT} or none, issuer {@code
 * pedalons}, no audience). Anything else is refused, an {@code id_token} first: its {@code typ} is
 * {@code JWT} with a URL as issuer, and it has no {@code userId}.
 */
@ApplicationScoped
public class AccessTokenVerifier {

  /** Retired by the release that stops issuing the previous form (docs/LEDGER_*.md API-268). */
  static final boolean ACCEPT_LEGACY = true;

  /** The token is not an access token of this backend. */
  public static final class InvalidAccessTokenException extends Exception {
    public InvalidAccessTokenException(String message) {
      super(message);
    }

    public InvalidAccessTokenException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  /** What the token names; {@code sessionId} is null for a token without {@code sid}. */
  public record VerifiedAccessToken(
      @Nullable Long sessionId, Long userId, Long domainId, String issuer) {}

  @Inject JwtKeys keys;

  private JwtConsumer consumer;

  @PostConstruct
  void init() {
    JwksVerificationKeyResolver resolver = new JwksVerificationKeyResolver(keys.verificationJwks());
    // A token without kid (the previous release's) is verified against each key in turn.
    resolver.setDisambiguateWithVerifySignature(true);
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
      String sid = claims.getClaimValue(TokenClaims.SESSION, String.class);
      return Optional.of(
          new VerifiedAccessToken(
              sid == null ? null : TsidUtils.toLong(sid),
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
    String issuer = claims.getIssuer();
    if (typ != null
        && (typ.equalsIgnoreCase(TokenClaims.ACCESS_TOKEN_TYPE)
            || typ.equalsIgnoreCase("application/" + TokenClaims.ACCESS_TOKEN_TYPE))) {
      if (issuer == null || !(issuer.startsWith("https://") || issuer.startsWith("http://"))) {
        throw new InvalidAccessTokenException("The issuer is not a URL");
      }
      List<String> audience = claims.hasAudience() ? claims.getAudience() : List.of();
      if (!audience.equals(List.of(Issuers.apiAudience(issuer)))) {
        throw new InvalidAccessTokenException("The audience is not the API");
      }
      requireTsid(claims, TokenClaims.SESSION);
    } else if (ACCEPT_LEGACY && (typ == null || typ.toUpperCase(Locale.ROOT).equals("JWT"))) {
      if (!Issuers.LEGACY.equals(issuer) || claims.hasAudience()) {
        throw new InvalidAccessTokenException("Not an access token");
      }
      if (claims.hasClaim(TokenClaims.SESSION)) {
        requireTsid(claims, TokenClaims.SESSION);
      }
    } else {
      throw new InvalidAccessTokenException("Unexpected token type");
    }
  }

  private static void requireTsid(JwtClaims claims, String name) throws Exception {
    String value = claims.getClaimValue(name, String.class);
    if (value == null || value.isBlank()) {
      throw new InvalidAccessTokenException("Missing claim " + name);
    }
    TsidUtils.toLong(value);
  }
}

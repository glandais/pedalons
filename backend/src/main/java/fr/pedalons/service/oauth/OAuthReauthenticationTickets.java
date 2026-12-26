package fr.pedalons.service.oauth;

import fr.pedalons.domain.platform.Domain;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.auth.TokenSigner;
import io.smallrye.jwt.build.Jwt;
import io.smallrye.jwt.build.JwtClaimsBuilder;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import org.jose4j.jwa.AlgorithmConstraints;
import org.jose4j.jwa.AlgorithmConstraints.ConstraintType;
import org.jose4j.jws.AlgorithmIdentifiers;
import org.jose4j.jwt.JwtClaims;
import org.jose4j.jwt.consumer.JwtConsumerBuilder;
import org.jose4j.jwt.consumer.JwtContext;
import org.jose4j.keys.resolvers.JwksVerificationKeyResolver;
import org.jspecify.annotations.Nullable;

/**
 * The ticket that says when an authorization request asking for a new sign-in was first seen
 * (docs/LEDGER_*.md API-275): a session opened after that time was opened for this request.
 *
 * <p>A short signed JWT, stored nowhere. It is bound to the request by a fingerprint of its
 * parameters and to the domain by its issuer. It names no person and gives nothing alone. Its
 * {@code typ} and its audience are its own, so it is not an access token, and no other token of this
 * backend is a ticket. Never log it.
 */
@ApplicationScoped
public class OAuthReauthenticationTickets {

  /** Long enough for a code sent by e-mail, which lives five minutes. */
  public static final Duration TTL = Duration.ofMinutes(15);

  private static final String TYPE = "oauth-reauth+jwt";
  private static final String AUDIENCE_PATH = "/oauth/reauthentication";

  /** When the request was seen, in epoch milliseconds: {@code iat} is only to the second. */
  private static final String REQUESTED_AT = "requested_at_ms";

  private static final String FINGERPRINT = "request_hash";

  /** Longer than any ticket: what is not one is not even parsed. */
  private static final int MAX_LENGTH = 2000;

  /** The parameters of the authorization request a ticket is bound to, as they were sent. */
  public record Request(
      @Nullable String clientId,
      @Nullable String redirectUri,
      @Nullable String codeChallenge,
      @Nullable String state,
      @Nullable String scope,
      @Nullable String nonce,
      @Nullable String resource) {}

  @Inject TokenSigner tokenSigner;
  @Inject JwtKeys keys;

  /** A ticket for {@code request} on {@code domain}, saying it was seen at {@code requestedAt}. */
  public String issue(Domain domain, Request request, Instant requestedAt) {
    String issuer = Issuers.of(domain);
    JwtClaimsBuilder claims =
        Jwt.claims()
            .issuer(issuer)
            .audience(issuer + AUDIENCE_PATH)
            .issuedAt(requestedAt)
            .expiresAt(requestedAt.plus(TTL))
            .claim(REQUESTED_AT, requestedAt.toEpochMilli())
            .claim(FINGERPRINT, fingerprint(request));
    return tokenSigner.sign(claims, TYPE);
  }

  /**
   * When {@code request} was seen, if {@code ticket} is a live ticket of {@code domain} for it.
   * Never throws: empty for anything else.
   */
  public Optional<Instant> verify(Domain domain, Request request, @Nullable String ticket) {
    if (ticket == null || ticket.isEmpty() || ticket.length() > MAX_LENGTH) {
      return Optional.empty();
    }
    String issuer = Issuers.of(domain);
    try {
      // No clock skew: this backend alone writes and reads the expiry.
      JwtContext context =
          new JwtConsumerBuilder()
              .setRequireExpirationTime()
              .setExpectedIssuer(issuer)
              .setExpectedAudience(issuer + AUDIENCE_PATH)
              .setJwsAlgorithmConstraints(
                  new AlgorithmConstraints(
                      ConstraintType.PERMIT, AlgorithmIdentifiers.RSA_USING_SHA256))
              .setVerificationKeyResolver(new JwksVerificationKeyResolver(keys.verificationJwks()))
              .build()
              .process(ticket);
      if (!TYPE.equals(context.getJoseObjects().get(0).getHeader("typ"))) {
        return Optional.empty();
      }
      JwtClaims claims = context.getJwtClaims();
      Number requestedAt = claims.getClaimValue(REQUESTED_AT, Number.class);
      if (requestedAt == null
          || !fingerprint(request).equals(claims.getClaimValue(FINGERPRINT, String.class))) {
        return Optional.empty();
      }
      return Optional.of(Instant.ofEpochMilli(requestedAt.longValue()));
    } catch (Exception e) {
      return Optional.empty();
    }
  }

  /**
   * SHA-256 over the parameters, each prefixed by its length, so that no two requests read the same
   * and an absent parameter is not an empty one. {@code client_id} and {@code redirect_uri} are
   * trimmed, as the request's validation trims them.
   */
  private static String fingerprint(Request request) {
    try {
      MessageDigest digest = MessageDigest.getInstance("SHA-256");
      for (String value :
          new String[] {
            trimmed(request.clientId()),
            trimmed(request.redirectUri()),
            request.codeChallenge(),
            request.state(),
            request.scope(),
            request.nonce(),
            request.resource()
          }) {
        byte[] bytes = value == null ? null : value.getBytes(StandardCharsets.UTF_8);
        digest.update(ByteBuffer.allocate(4).putInt(bytes == null ? -1 : bytes.length).array());
        if (bytes != null) {
          digest.update(bytes);
        }
      }
      return Base64.getUrlEncoder().withoutPadding().encodeToString(digest.digest());
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 not available", e);
    }
  }

  private static @Nullable String trimmed(@Nullable String value) {
    return value == null ? null : value.trim();
  }
}

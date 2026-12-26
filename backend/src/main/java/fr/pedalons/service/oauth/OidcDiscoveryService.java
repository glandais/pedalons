package fr.pedalons.service.oauth;

import fr.pedalons.dto.oauth.JsonWebKeyDto;
import fr.pedalons.dto.oauth.JsonWebKeySetDto;
import fr.pedalons.dto.oauth.OAuthServerMetadata;
import fr.pedalons.service.auth.Issuers;
import fr.pedalons.service.auth.JwtKeys;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.annotation.Public;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.List;

/**
 * What a client library reads to find the endpoints and the keys of the domain's authorization
 * server (docs/LEDGER_*.md API-268). Public, and the same for everyone on a domain.
 */
@ApplicationScoped
public class OidcDiscoveryService {

  @Inject DomainResolver domainResolver;
  @Inject JwtKeys jwtKeys;
  @Inject ClientMetadataDocuments clientMetadataDocuments;

  /**
   * The metadata of the domain the request names (an alias answers with its parent's). Not found
   * for an unknown host.
   *
   * <p>{@code authorization_response_iss_parameter_supported} is true (RFC 9207): the success
   * redirection and the refusal, built by the server on the authorization request's reading, both
   * carry {@code iss} (docs/LEDGER_*.md API-201).
   *
   * <p>{@code max_age} is served too, but no member of the metadata says so: {@code auth_time} among
   * the claims is what an application relies on (docs/LEDGER_*.md API-275).
   */
  @Public
  public OAuthServerMetadata metadata() {
    String issuer = Issuers.of(domainResolver.getDomain());
    return new OAuthServerMetadata(
        issuer,
        issuer + "/oauth/authorize",
        issuer + "/api/oauth/token",
        issuer + "/api/oauth/userinfo",
        issuer + "/api/oauth/jwks",
        issuer + "/api/oauth/revoke",
        OAuthScopes.SUPPORTED_PROTOCOL,
        List.of("none", "login", "consent"),
        List.of("code"),
        List.of("query"),
        List.of("authorization_code", "refresh_token"),
        List.of("S256"),
        List.of("none"),
        List.of("none"),
        List.of("public"),
        List.of("RS256"),
        List.of(
            "iss",
            "sub",
            "aud",
            "exp",
            "iat",
            "auth_time",
            "nonce",
            "at_hash",
            "name",
            "picture",
            "locale",
            "zoneinfo",
            "email",
            "email_verified"),
        false,
        false,
        false,
        true,
        clientMetadataDocuments.isEnabled());
  }

  @Public
  public JsonWebKeySetDto jwks() {
    return new JsonWebKeySetDto(
        jwtKeys.publicJwks().stream()
            .map(k -> new JsonWebKeyDto(k.kty(), k.use(), k.alg(), k.kid(), k.n(), k.e()))
            .toList());
  }
}

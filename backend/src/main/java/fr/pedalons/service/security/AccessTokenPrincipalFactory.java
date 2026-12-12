package fr.pedalons.service.security;

import io.smallrye.jwt.auth.principal.DefaultJWTCallerPrincipal;
import io.smallrye.jwt.auth.principal.JWTAuthContextInfo;
import io.smallrye.jwt.auth.principal.JWTCallerPrincipal;
import io.smallrye.jwt.auth.principal.JWTCallerPrincipalFactory;
import io.smallrye.jwt.auth.principal.ParseException;
import io.smallrye.jwt.auth.principal.PrincipalUtils;
import jakarta.annotation.Priority;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Alternative;
import jakarta.inject.Inject;
import org.jose4j.jwt.consumer.JwtContext;

/**
 * Where every bearer token of the API is verified (docs/LEDGER_*.md API-268): signature, expiry and
 * form, by {@link AccessTokenVerifier}. It replaces SmallRye's own factory, which cannot check the
 * {@code typ} header nor tell the two issuers' forms apart; the issuer, for its part, is checked
 * against the domain by {@link PedalonsQueryContext}.
 *
 * <p>{@code DefaultJWTParser} gets its factory by CDI injection, so this alternative is the one it
 * calls for each request carrying a bearer; Quarkus's {@code MpJwtValidator} turns a {@link
 * ParseException} into an {@code AuthenticationFailedException}, hence a 401 before any filter,
 * {@code @PermitAll} endpoints included.
 */
@ApplicationScoped
@Alternative
@Priority(1)
public class AccessTokenPrincipalFactory extends JWTCallerPrincipalFactory {

  @Inject AccessTokenVerifier verifier;

  @Override
  public JWTCallerPrincipal parse(String token, JWTAuthContextInfo authContextInfo)
      throws ParseException {
    try {
      JwtContext context = verifier.verify(token);
      PrincipalUtils.setClaims(context.getJwtClaims(), token, authContextInfo);
      String typ = context.getJoseObjects().get(0).getHeader("typ");
      return new DefaultJWTCallerPrincipal(typ, context.getJwtClaims());
    } catch (Exception e) {
      throw new ParseException(e.getMessage(), e);
    }
  }
}

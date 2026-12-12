package fr.pedalons.service.auth;

import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import org.eclipse.microprofile.config.inject.ConfigProperty;

@ApplicationScoped
public class JwtService {

  @Inject TokenSigner tokenSigner;

  @ConfigProperty(name = "pedalons.auth.jwt.expiry-minutes", defaultValue = "15")
  int accessTokenExpiryMinutes;

  /**
   * The access token of {@code session}, which it names ({@code sid}) so that revoking the session
   * ends the token (docs/LEDGER_*.md API-268). Persist the session first: it needs its id.
   */
  public String generateAccessToken(User user, AuthSession session) {
    return tokenSigner.accessToken(user, session, Duration.ofMinutes(accessTokenExpiryMinutes));
  }

  public int getAccessTokenExpirySeconds() {
    return accessTokenExpiryMinutes * 60;
  }
}

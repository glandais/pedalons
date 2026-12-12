package fr.pedalons.service.device;

import fr.pedalons.domain.auth.AuthSession;
import fr.pedalons.domain.user.User;
import fr.pedalons.service.auth.TokenSigner;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import org.eclipse.microprofile.config.inject.ConfigProperty;

/**
 * JWT service for device OAuth tokens with longer expiry times suitable for device connectivity.
 * Used by both Karoo and Garmin devices.
 */
@ApplicationScoped
public class DeviceJwtService {

  @Inject TokenSigner tokenSigner;

  /**
   * 15 minutes, like the site's: the token is a JWT, which nothing revokes before it expires (audit
   * M9, docs/LEDGER_*.md SEC-11). The device refreshes more often, that is all.
   */
  @ConfigProperty(name = "pedalons.device.jwt.access-token-expiry-minutes", defaultValue = "15")
  int accessTokenExpiryMinutes;

  @ConfigProperty(name = "pedalons.device.jwt.refresh-token-expiry-days", defaultValue = "90")
  int refreshTokenExpiryDays;

  /**
   * Generate an access token for a device or an application.
   *
   * @param user The authenticated user
   * @param session The session the pairing or the authorization opened: the token names it, and
   *     {@link DeviceSessionFilter} refuses the token as soon as it is revoked, so unpairing does
   *     not wait for the token to expire. Its {@code deviceClient} is the token's {@code client}.
   * @return JWT access token
   */
  public String generateAccessToken(User user, AuthSession session) {
    return tokenSigner.accessToken(user, session, Duration.ofMinutes(accessTokenExpiryMinutes));
  }

  public int getAccessTokenExpirySeconds() {
    return accessTokenExpiryMinutes * 60;
  }

  public int getRefreshTokenExpiryDays() {
    return refreshTokenExpiryDays;
  }
}

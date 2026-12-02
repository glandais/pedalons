package fr.pedalons.service.gps;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.enums.GpsOAuthVersion;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminOAuth1Client;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Converts a member's Garmin connection from OAuth 1.0a to OAuth 2.0 by Garmin's token exchange
 * (docs/LEDGER_*.md API-61), once the domain's credential has switched to OAuth 2.0: nobody has to
 * reconnect. The connection row is kept — its id, {@code autoSync}, the route sync's tracking rows.
 *
 * <p>The exchange is signed with the OAuth 1.0a consumer secret the credential kept when it
 * switched ({@link DomainGpsCredential#getLegacyOauth1SecretEncrypted()}), the client id being the
 * same consumer key. Every credential is per domain: it is resolved from the connection's own
 * domain, never from a request (the background has none).
 *
 * <p><b>The conversion owns its transaction</b> ({@link #convertNow}): Garmin issues the OAuth 2.0
 * tokens once, so they must be stored as soon as they are obtained and never lost to a rollback of
 * unrelated work of a caller (a GPX read, an upload). It serialises per connection: the row is
 * locked and re-read first, so a second caller — a manual upload, the route sync, the batch of
 * {@link GarminTokenMigrationScheduler}, the other backend of a rolling deploy — finds it already
 * converted instead of exchanging twice. The member's Garmin user id is fetched after the commit, in
 * a transaction of its own, so that no transaction ever spans two remote calls.
 *
 * <p><b>A refusal proves nothing until an exchange succeeded</b>: a wrong consumer secret, or a
 * partner application Garmin has not converted yet, is refused exactly like a revoked token. So
 * callers act on a refusal (mark the connection to reconnect, drop it) only once {@link
 * #isExchangeProven} for the domain.
 */
@ApplicationScoped
public class GarminTokenMigration {

  private static final Logger LOG = Logger.getLogger(GarminTokenMigration.class);

  @Inject TokenEncryptionService encryptionService;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject DomainGpsCredentialService credentialService;
  @Inject GarminOAuth1Client garminOAuth1Client;
  @Inject GarminClient garminClient;

  /** Domains where an exchange succeeded since this backend started: their credential works. */
  private final Set<Long> provenDomains = ConcurrentHashMap.newKeySet();

  /**
   * Whether an exchange succeeded for the domain, so that a refusal can be taken for a refused
   * token rather than for a credential Garmin does not accept. In memory: false again after a
   * restart, which only makes callers more careful.
   */
  public boolean isExchangeProven(Long domainId) {
    return provenDomains.contains(domainId);
  }

  void markExchangeProven(Long domainId) {
    provenDomains.add(domainId);
  }

  /** For the tests: no domain proven. */
  void resetProvenForTests() {
    provenDomains.clear();
  }

  /**
   * Whether the connection is an OAuth 1.0a Garmin one that {@link #convertNow} can convert: its
   * domain's credential is OAuth 2.0 and still holds the consumer secret to sign the exchange.
   */
  public static boolean isConvertible(
      GpsServiceConnection connection, DomainGpsCredential credential) {
    return connection.getServiceType() == GpsServiceType.GARMIN
        && credential.getServiceType() == GpsServiceType.GARMIN
        && connection.oauthVersion() == GpsOAuthVersion.OAUTH1
        && credential.getOauthVersion() == GpsOAuthVersion.OAUTH2
        && credential.getLegacyOauth1SecretEncrypted() != null;
  }

  /**
   * The OAuth 1.0a signature of a convertible connection, for the calls that need no OAuth 2.0
   * token (deregistration, the clean-up of placed routes): the connection is not converted for
   * them. Needs a managed connection, or one whose fields are loaded.
   */
  public GpsAuth legacyAuth(GpsServiceConnection connection, DomainGpsCredential credential) {
    checkSameDomain(connection, credential);
    byte[] legacySecret = credential.getLegacyOauth1SecretEncrypted();
    byte[] tokenSecret = connection.getAccessTokenSecretEncrypted();
    if (legacySecret == null || tokenSecret == null) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }
    return GarminOAuth1Client.auth(
        credential,
        encryptionService.decrypt(legacySecret),
        encryptionService.decrypt(connection.getAccessTokenEncrypted()),
        encryptionService.decrypt(tokenSecret));
  }

  /** {@link #convertNow(Long, boolean)} with the user id fetched. */
  public boolean convertNow(Long connectionId) {
    return convertNow(connectionId, true);
  }

  /**
   * Converts the connection in a transaction of its own that does nothing else, then (optionally)
   * fetches the member's Garmin user id and stores it in another. To be called <b>before</b> the
   * caller's own transaction reads the connection: a managed copy loaded earlier is stale. Does
   * nothing when the connection is gone, not convertible, or already converted by another caller.
   *
   * @param fetchUserId false for a caller that cannot afford a second remote call (the next token
   *     refresh fills the id then, {@link GpsConnectionTokens})
   * @return true when this call converted the connection
   * @throws GpsTokenRefusedException when Garmin refuses the token (revoked, expired) or the
   *     consumer credentials, see {@link #isExchangeProven}
   * @throws RuntimeException on any other failure, a rate limit included: nothing was changed, the
   *     conversion can be tried again later
   */
  public boolean convertNow(Long connectionId, boolean fetchUserId) {
    String accessToken =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              GpsServiceConnection connection = connectionRepository.findById(connectionId);
              if (connection == null) {
                return null;
              }
              Optional<DomainGpsCredential> credential =
                  credentialService.getCredentials(
                      connection.getUser().getDomain().getId(), GpsServiceType.GARMIN);
              if (credential.isEmpty() || !isConvertible(connection, credential.get())) {
                return null;
              }
              return convert(connection, credential.get());
            });
    if (accessToken == null) {
      return false;
    }
    if (fetchUserId) {
      fillUserId(connectionId, accessToken);
    }
    return true;
  }

  private static void checkSameDomain(
      GpsServiceConnection connection, DomainGpsCredential credential) {
    if (!connection.getUser().getDomain().getId().equals(credential.getDomain().getId())) {
      // Every credential is per domain: never a domain's secret on another domain's connection.
      throw new IllegalArgumentException("Credential of another domain");
    }
  }

  /**
   * The exchange and the storing of its tokens on the managed connection, in the caller's
   * transaction (that of {@link #convertNow}).
   *
   * @return the new access token, null when another caller converted the connection meanwhile
   */
  private @Nullable String convert(
      GpsServiceConnection connection, DomainGpsCredential credential) {
    checkSameDomain(connection, credential);
    // Locked and re-read: what another transaction committed is seen.
    connectionRepository.getEntityManager().refresh(connection, LockModeType.PESSIMISTIC_WRITE);
    if (connection.oauthVersion() != GpsOAuthVersion.OAUTH1) {
      return null;
    }
    byte[] legacySecret = credential.getLegacyOauth1SecretEncrypted();
    byte[] tokenSecret = connection.getAccessTokenSecretEncrypted();
    if (legacySecret == null || tokenSecret == null) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }
    TokenResponse tokens =
        garminOAuth1Client.exchangeToken(
            credential.getClientId(),
            encryptionService.decrypt(legacySecret),
            encryptionService.decrypt(connection.getAccessTokenEncrypted()),
            encryptionService.decrypt(tokenSecret));
    markExchangeProven(credential.getDomain().getId());

    connection.setAccessTokenEncrypted(encryptionService.encrypt(tokens.accessToken()));
    connection.setRefreshTokenEncrypted(
        tokens.refreshToken() != null ? encryptionService.encrypt(tokens.refreshToken()) : null);
    connection.setTokenExpiresAt(
        tokens.expiresIn() != null ? Instant.now().plusSeconds(tokens.expiresIn()) : null);
    // What makes it an OAuth 2.0 connection.
    connection.setAccessTokenSecretEncrypted(null);
    connectionRepository.persist(connection);
    LOG.infof("Converted user %d's Garmin connection to OAuth 2.0", connection.getUser().getId());
    return tokens.accessToken();
  }

  /**
   * The member's Garmin user id (docs/LEDGER_*.md API-61, part B), fetched with the new bearer
   * token outside any transaction, then stored in a short one. A failure leaves it null: the next
   * refresh fills it ({@link GpsConnectionTokens}).
   */
  private void fillUserId(Long connectionId, String accessToken) {
    try {
      String userId = garminClient.fetchExternalUserId(new GpsAuth.Bearer(accessToken));
      if (userId == null) {
        return;
      }
      QuarkusTransaction.requiringNew()
          .run(() -> {
            GpsServiceConnection connection = connectionRepository.findById(connectionId);
            if (connection != null && connection.getExternalUserId() == null) {
              connection.setExternalUserId(userId);
              connectionRepository.persist(connection);
            }
          });
    } catch (RuntimeException e) {
      LOG.warnf("Garmin user id not fetched: %s", e.getClass().getSimpleName());
    }
  }
}

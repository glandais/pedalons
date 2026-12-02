package fr.pedalons.service.gps;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ServiceUnavailableException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsOAuthState;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.GpsOAuthUrlResponse;
import fr.pedalons.dto.gps.response.GpsServiceConnectionDto;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.enums.GpsConnectReturn;
import fr.pedalons.enums.GpsOAuthVersion;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminOAuth1Client;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsServiceClient;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.HammerheadClient;
import fr.pedalons.infrastructure.gps.PkceUtils;
import fr.pedalons.infrastructure.gps.RouteMeta;
import fr.pedalons.infrastructure.gps.RouteUploadResult;
import fr.pedalons.infrastructure.gps.TokenResponse;
import fr.pedalons.infrastructure.gps.WahooClient;
import fr.pedalons.infrastructure.security.TokenEncryptionService;
import fr.pedalons.repository.gps.GpsOAuthStateRepository;
import fr.pedalons.repository.gps.GpsRouteSyncRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.repository.user.UserRepository;
import fr.pedalons.service.gps.sync.GpsRouteSyncService;
import fr.pedalons.service.route.RouteService;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.PedalonsQueryContext;
import fr.pedalons.service.security.annotation.Logged;
import fr.pedalons.service.security.annotation.Public;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Main service for GPS device integrations.
 * Handles OAuth flow, token management, and route uploads.
 */
@ApplicationScoped
public class GpsService {

  private static final Logger LOG = Logger.getLogger(GpsService.class);

  @Inject GpsOAuthStateRepository oauthStateRepository;

  @Inject GpsServiceConnectionRepository connectionRepository;

  @Inject GpsRouteSyncRepository routeSyncRepository;

  @Inject UserRepository userRepository;

  @Inject TokenEncryptionService encryptionService;

  @Inject HammerheadClient hammerheadClient;

  @Inject GarminClient garminClient;

  @Inject GarminOAuth1Client garminOAuth1Client;

  @Inject WahooClient wahooClient;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject RouteService routeService;

  @Inject GpsRouteGpx routeGpx;

  @Inject GpsConnectionTokens tokens;

  @Inject GpsRouteSyncService routeSyncService;

  @Inject DomainGpsCredentialService credentialService;

  @Inject DomainResolver domainResolver;

  @Inject GarminTokenMigration tokenMigration;

  /**
   * Get the appropriate client for a service type.
   */
  private GpsServiceClient getClient(GpsServiceType serviceType) {
    return switch (serviceType) {
      case HAMMERHEAD -> hammerheadClient;
      case GARMIN -> garminClient;
      case WAHOO -> wahooClient;
    };
  }

  /**
   * The protocol the domain's credential for this service uses. Without a credential, OAuth 2.0:
   * the client then refuses with {@code GPS_SERVICE_NOT_CONFIGURED}, as before.
   */
  private GpsOAuthVersion oauthVersion(GpsServiceType serviceType) {
    return credentialService
        .getCredentials(serviceType)
        .map(DomainGpsCredential::getOauthVersion)
        .orElse(GpsOAuthVersion.OAUTH2);
  }

  /**
   * Initiate OAuth flow for connecting a GPS service.
   * Returns the authorization URL to redirect the user to.
   */
  @Logged
  @Transactional
  public GpsOAuthUrlResponse initiateOAuth(GpsServiceType serviceType) {
    return initiateOAuth(serviceType, GpsConnectReturn.PROFILE);
  }

  /**
   * Initiate OAuth flow for connecting a GPS service, the callback then sending the browser back to
   * {@code returnTo}.
   */
  @Logged
  @Transactional
  public GpsOAuthUrlResponse initiateOAuth(GpsServiceType serviceType, GpsConnectReturn returnTo) {
    // Check if GPS service is configured for this domain
    if (!credentialService.isServiceAvailable(serviceType)) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }

    Long userId = pedalonsContext.getUserId();
    GpsOAuthVersion oauthVersion = oauthVersion(serviceType);

    // Check if already connected. A connection made under the other protocol is useless since the
    // domain switched its credential: the new one replaces it (handleCallback reuses the row). So
    // is one whose tokens the service refuses (docs/LEDGER_*.md API-120): authorizing it again is
    // the reconnection both clients offer, and it keeps the opt-in and the tracking rows.
    // An OAuth 1.0a Garmin connection the domain can convert (docs/LEDGER_*.md API-61) is a
    // connected one: it becomes OAuth 2.0 at its next use, or in the background.
    Optional<DomainGpsCredential> domainCredential = credentialService.getCredentials(serviceType);
    connectionRepository
        .findByUserAndService(userId, serviceType)
        .filter(existing ->
            existing.oauthVersion() == oauthVersion
                || domainCredential
                    .filter(c -> GarminTokenMigration.isConvertible(existing, c))
                    .isPresent())
        .filter(existing -> existing.getSyncReconnectRequiredAt() == null)
        .ifPresent(existing -> {
          throw new BusinessException(ErrorCode.GPS_SERVICE_ALREADY_CONNECTED);
        });

    Long domainId = pedalonsContext.getDomainId();

    User user =
        userRepository
            .findActiveByIdAndDomain(domainId, userId)
            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

    String redirectUri =
        domainResolver.getEffectiveBaseUrl()
            + "/api/gps/callback/"
            + serviceType.name().toLowerCase();

    if (oauthVersion == GpsOAuthVersion.OAUTH1) {
      return initiateOAuth1(user, serviceType, redirectUri, domainId, returnTo);
    }

    // Generate state for CSRF protection
    byte[] stateBytes = new byte[32];
    new SecureRandom().nextBytes(stateBytes);
    String state = Base64.getUrlEncoder().withoutPadding().encodeToString(stateBytes);

    GpsServiceClient client = getClient(serviceType);
    String authUrl;
    String codeVerifier = null;

    if (client.supportsPkce()) {
      // Generate PKCE code verifier and challenge
      codeVerifier = PkceUtils.generateCodeVerifier();
      String codeChallenge = PkceUtils.generateCodeChallenge(codeVerifier);
      authUrl = client.getAuthorizationUrl(state, redirectUri, codeChallenge);
    } else {
      authUrl = client.getAuthorizationUrl(state, redirectUri);
    }

    oauthStateRepository.persist(
        new GpsOAuthState(
            user,
            state,
            serviceType,
            Instant.now().plusSeconds(600),
            codeVerifier,
            redirectUri,
            domainId,
            returnTo));

    return new GpsOAuthUrlResponse(authUrl);
  }

  /**
   * OAuth 1.0a (Garmin only): Garmin's callback names the request token, not a state of ours, so
   * the request token is what the state row is found by — as unguessable, and as single-use.
   */
  private GpsOAuthUrlResponse initiateOAuth1(
      User user,
      GpsServiceType serviceType,
      String redirectUri,
      Long domainId,
      GpsConnectReturn returnTo) {
    requireGarmin(serviceType);
    GarminOAuth1Client.Token requestToken = garminOAuth1Client.requestToken(redirectUri);

    GpsOAuthState oauthState =
        new GpsOAuthState(
            user,
            requestToken.token(),
            serviceType,
            Instant.now().plusSeconds(600),
            null,
            redirectUri,
            domainId,
            returnTo);
    oauthState.setRequestTokenSecretEncrypted(encryptionService.encrypt(requestToken.secret()));
    oauthStateRepository.persist(oauthState);

    return new GpsOAuthUrlResponse(garminOAuth1Client.authorizationUrl(requestToken.token()));
  }

  /**
   * Where the callback carrying {@code state} sends the browser back to — read before
   * {@link #handleCallback} consumes the state, and for a refusal, which never reaches it. An
   * OAuth 1.0a callback passes its request token, which is what its state row is keyed by. An
   * unknown, expired or foreign state, or one written before API-63, gives the profile.
   */
  @Transactional
  @Public
  public GpsConnectReturn findReturnTarget(String state) {
    Long domainId = pedalonsContext.getDomainId();
    return oauthStateRepository
        .findValidByState(state)
        .filter(s -> s.getDomainId().equals(domainId))
        .map(GpsOAuthState::getReturnTo)
        .orElse(GpsConnectReturn.PROFILE);
  }

  /**
   * Handle OAuth callback after user authorizes.
   * Exchanges code for tokens and stores the connection.
   */
  @Transactional
  @Public
  public void handleCallback(GpsServiceType serviceType, String code, String state) {
    GpsOAuthState oauthState = consumeState(serviceType, state);
    // A request token is no OAuth 2.0 state, even though it sits in the same column.
    if (oauthState.getRequestTokenSecretEncrypted() != null) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }

    String redirectUri = oauthState.getRedirectUri();

    // Exchange code for tokens
    GpsServiceClient client = getClient(serviceType);
    TokenResponse tokens;
    if (client.supportsPkce() && oauthState.getCodeVerifier() != null) {
      tokens = client.exchangeCode(code, redirectUri, oauthState.getCodeVerifier());
    } else {
      tokens = client.exchangeCode(code, redirectUri);
    }

    GpsServiceConnection connection = connectionFor(oauthState);

    // Store encrypted tokens
    connection.setAccessTokenEncrypted(encryptionService.encrypt(tokens.accessToken()));
    connection.setAccessTokenSecretEncrypted(null);
    if (tokens.refreshToken() != null) {
      connection.setRefreshTokenEncrypted(encryptionService.encrypt(tokens.refreshToken()));
    }
    if (tokens.expiresIn() != null) {
      connection.setTokenExpiresAt(Instant.now().plusSeconds(tokens.expiresIn()));
    }
    String externalUserId = tokens.userId();
    if (serviceType == GpsServiceType.GARMIN) {
      // The access token is no user identifier at Garmin; a failure leaves it to a later refresh.
      try {
        String garminUserId = client.fetchExternalUserId(new GpsAuth.Bearer(tokens.accessToken()));
        if (garminUserId != null) {
          externalUserId = garminUserId;
        }
      } catch (RuntimeException e) {
        LOG.warnf("Garmin user id not fetched: %s", e.getClass().getSimpleName());
      }
    }
    connection.setExternalUserId(externalUserId);
    connection.setConnectedAt(Instant.now());
    clearSyncBlocks(connection);

    connectionRepository.persist(connection);
    LOG.infof("User %d connected to %s", oauthState.getUser().getId(), serviceType);
  }

  /**
   * Handle the OAuth 1.0a callback (Garmin only): exchanges the request token and its verifier for
   * an access token, and stores the connection.
   */
  @Transactional
  @Public
  public void handleOAuth1Callback(GpsServiceType serviceType, String oauthToken, String verifier) {
    requireGarmin(serviceType);
    GpsOAuthState oauthState = consumeState(serviceType, oauthToken);
    byte[] requestTokenSecret = oauthState.getRequestTokenSecretEncrypted();
    if (requestTokenSecret == null) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }

    GarminOAuth1Client.Token accessToken =
        garminOAuth1Client.accessToken(
            oauthToken, encryptionService.decrypt(requestTokenSecret), verifier);

    GpsServiceConnection connection = connectionFor(oauthState);
    connection.setAccessTokenEncrypted(encryptionService.encrypt(accessToken.token()));
    connection.setAccessTokenSecretEncrypted(encryptionService.encrypt(accessToken.secret()));
    // An OAuth 1.0a token neither expires nor refreshes: nothing of an OAuth 2.0 one may linger.
    connection.setRefreshTokenEncrypted(null);
    connection.setTokenExpiresAt(null);
    connection.setExternalUserId(null);
    connection.setConnectedAt(Instant.now());
    clearSyncBlocks(connection);

    connectionRepository.persist(connection);
    LOG.infof("User %d connected to %s over OAuth 1.0a", oauthState.getUser().getId(), serviceType);
  }

  /**
   * Finds the pending authorization a callback refers to, checks it belongs to this service and
   * domain, and deletes it: it is single-use.
   */
  private GpsOAuthState consumeState(GpsServiceType serviceType, String state) {
    // Validate state (findValidByState filters expired states)
    GpsOAuthState oauthState =
        oauthStateRepository
            .findValidByState(state)
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_INVALID_STATE));

    if (oauthState.getServiceType() != serviceType) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }

    Long currentDomainId = pedalonsContext.getDomainId();
    if (!oauthState.getDomainId().equals(currentDomainId)) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }

    // Delete state immediately after validation (single use)
    oauthStateRepository.delete(oauthState);
    return oauthState;
  }

  /** The user's connection to the state's service, existing or new. */
  private GpsServiceConnection connectionFor(GpsOAuthState oauthState) {
    Long userId = oauthState.getUser().getId();
    // Get user from stored userId (user is not authenticated during callback)
    User user =
        userRepository
            .findActiveByIdAndDomain(oauthState.getDomainId(), userId)
            .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));

    return connectionRepository
        .findByUserAndService(userId, oauthState.getServiceType())
        .orElseGet(() -> new GpsServiceConnection(user, oauthState.getServiceType()));
  }

  /**
   * A reconnection is what lifts a stop of the route sync (docs/LEDGER_*.md API-120): fresh tokens,
   * a fresh consent. The opt-in and the tracking rows stay — a reconnection keeps the connection's
   * id — and every automatic row is due again, its failures forgotten: those that ran out of
   * attempts while the tokens were refused would otherwise wait for their route to change, and a
   * removal for good. Bulk updates (the entity never writes the stop columns); a new connection
   * has nothing to lift.
   */
  private void clearSyncBlocks(GpsServiceConnection connection) {
    if (connection.getId() == null) {
      return;
    }
    connectionRepository.clearSyncBlocks(connection.getId());
    routeSyncRepository.resetAttempts(connection.getId(), Instant.now());
  }

  private static void requireGarmin(GpsServiceType serviceType) {
    if (serviceType != GpsServiceType.GARMIN) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }
  }

  /**
   * Disconnect a GPS service. The routes the automatic sync placed at the service are removed
   * first, as far as possible, while the tokens are still there (docs/LEDGER_*.md API-120 D9):
   *
   * <ol>
   *   <li>the sync is turned off, so the planner stops producing for this connection;
   *   <li>the clean-up calls the service, outside any transaction, errors ignored;
   *   <li>the tracking rows go, then the connection.
   * </ol>
   */
  @Logged
  public void disconnect(GpsServiceType serviceType) {
    Long userId = pedalonsContext.getUserId();
    Long domainId = pedalonsContext.getDomainId();
    Long connectionId =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              GpsServiceConnection connection =
                  connectionRepository
                      .findByUserAndService(userId, serviceType)
                      .orElseThrow(
                          () -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));
              connection.setAutoSync(false);
              return connection.getId();
            });

    routeSyncService.removeAutoSyncedRoutes(domainId, connectionId);
    routeSyncService.deregisterUser(domainId, connectionId);

    QuarkusTransaction.requiringNew()
        .run(() -> {
          routeSyncRepository.deleteByConnection(connectionId);
          connectionRepository.deleteById(connectionId);
        });
    LOG.infof("User %d disconnected from %s", userId, serviceType);
  }

  /**
   * Turns the automatic route sync of one connected service on or off (docs/LEDGER_*.md API-120).
   * Turning it off removes from the service, within the next minute, the upcoming routes the sync
   * placed there (D6). Turning it on makes every automatic row due again, failures forgotten. A
   * connection waiting for a reconnection stays so: only a reconnection lifts it.
   */
  @Logged
  @Transactional
  public GpsServiceConnectionDto setAutoSync(GpsServiceType serviceType, boolean enabled) {
    Long userId = pedalonsContext.getUserId();
    GpsServiceConnection connection =
        connectionRepository
            .findByUserAndService(userId, serviceType)
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));
    if (enabled && !connection.isAutoSync()) {
      routeSyncRepository.resetAttempts(connection.getId(), Instant.now());
    }
    connection.setAutoSync(enabled);
    connectionRepository.persist(connection);
    return routeSyncService.toDtos(pedalonsContext.getDomainId(), List.of(connection)).getFirst();
  }

  /**
   * Get all GPS service connections for the current user.
   */
  @Logged
  public List<GpsServiceConnectionDto> getConnectionsForUser() {
    Long userId = pedalonsContext.getUserId();
    return routeSyncService.toDtos(
        pedalonsContext.getDomainId(), connectionRepository.findByUser(userId));
  }

  /**
   * Get all GPS service types that are available (configured) for the current domain.
   */
  @Logged
  public List<GpsServiceType> getAvailableServices() {
    return credentialService.getAvailableServices();
  }

  /**
   * Upload a route to a connected GPS service — web, mobile and the Karoo's
   * {@code POST /api/device/routes/{team}/{route}/sync} alike. Through the route sync's tracking
   * rows (docs/LEDGER_*.md API-120): a route already at the service, sent by the sync or by an
   * earlier manual upload, is updated in place rather than copied ({@link
   * GpsRouteSyncService#uploadManually}).
   *
   * <p>Not {@code @Transactional}: the route and the connection are resolved in one short
   * transaction, the service is called outside any.
   */
  @Logged
  public RouteUploadResponse uploadRoute(
      GpsServiceType serviceType, String teamSlug, String routeSlug) {
    Long userId = pedalonsContext.getUserId();
    Long domainId = pedalonsContext.getDomainId();
    // Before the transaction that reads the connection, and in a transaction of its own.
    convertIfStale(userId, domainId, serviceType, true);
    record Resolved(Long routeId, @Nullable Long connectionId) {}
    Resolved resolved =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              Route route = routeService.get(teamSlug, routeSlug);
              GpsServiceConnection connection =
                  connectionRepository
                      .findByUserAndService(userId, serviceType)
                      .orElseThrow(
                          () -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));
              if (dropIfStale(connection, userId, serviceType)) {
                return new Resolved(route.getId(), null);
              }
              return new Resolved(route.getId(), connection.getId());
            });
    if (resolved.connectionId() == null) {
      // Thrown once the deletion is committed: the connection is gone, a new one is needed.
      throw new ConflictException(ErrorCode.GPS_RECONNECT_REQUIRED);
    }
    return routeSyncService.uploadManually(
        domainId, userId, resolved.connectionId(), resolved.routeId());
  }

  /**
   * A Garmin connection made over OAuth 1.0a on a domain now on OAuth 2.0, whose credential kept
   * its consumer secret, is converted by Garmin's token exchange and kept (docs/LEDGER_*.md
   * API-61) — in a transaction of its own ({@link GarminTokenMigration#convertNow}), called before
   * the caller's transaction reads the connection, so that the tokens Garmin issued are never lost
   * to a rollback of the upload.
   *
   * <p>A failure of the exchange that may pass (5xx, I/O, 429) is thrown and drops nothing. So is
   * a refusal while no exchange has succeeded in the domain: it may be the credential Garmin does
   * not accept rather than a revoked token. Only a refusal after a success leaves the connection to
   * {@link #dropIfStale}.
   */
  private void convertIfStale(
      Long userId, Long domainId, GpsServiceType serviceType, boolean fetchUserId) {
    if (serviceType != GpsServiceType.GARMIN) {
      return;
    }
    Long connectionId =
        QuarkusTransaction.requiringNew()
            .call(() ->
                connectionRepository
                    .findByUserAndService(userId, serviceType)
                    .filter(c ->
                        credentialService
                            .getCredentials(serviceType)
                            .filter(credential -> GarminTokenMigration.isConvertible(c, credential))
                            .isPresent())
                    .map(GpsServiceConnection::getId)
                    .orElse(null));
    if (connectionId == null) {
      return;
    }
    try {
      tokenMigration.convertNow(connectionId, fetchUserId);
    } catch (RuntimeException e) {
      if (!GpsTokenRefusedException.isCausedBy(e)) {
        throw e;
      }
      if (!tokenMigration.isExchangeProven(domainId)) {
        LOG.errorf(
            "Garmin refused the token exchange of user %d's connection and none has succeeded in"
                + " domain %d yet; the connection is kept",
            userId, domainId);
        throw new ServiceUnavailableException(ErrorCode.GPS_UPLOAD_FAILED);
      }
      LOG.infof("Garmin refused the token exchange of user %d's connection", userId);
    }
  }

  /**
   * The domain switched its credential to the other protocol since this connection was made, and
   * {@link #convertIfStale} did not convert it (OAuth 2.0 → 1.0a, no consumer secret kept, or a
   * token Garmin refused): its tokens are worthless. Dropped rather than kept — the user is asked
   * to reconnect, and the failure is returned, not thrown, so that the deletion commits. Its
   * tracking rows go with it (the foreign key cascades).
   *
   * @return true when the connection was dropped
   */
  private boolean dropIfStale(
      GpsServiceConnection connection, Long userId, GpsServiceType serviceType) {
    if (connection.oauthVersion() == oauthVersion(serviceType)) {
      return false;
    }
    routeSyncRepository.deleteByConnection(connection.getId());
    connectionRepository.delete(connection);
    LOG.infof(
        "Dropped user %d's %s connection made over another OAuth version", userId, serviceType);
    return true;
  }

  /**
   * Uploads GPX bytes to the current user's connection on a GPS service. The bytes may come from a
   * route's stored asset or from a GPX preview, which owns no asset.
   */
  @Transactional
  @Logged
  public RouteUploadResponse uploadGpx(GpsServiceType serviceType, byte[] gpxContent, String name) {
    return uploadGpx(serviceType, gpxContent, RouteMeta.manual(name));
  }

  /**
   * As {@link #uploadGpx(GpsServiceType, byte[], String)}, with the course points of the route
   * (docs/LEDGER_*.md WEB-100, C3c).
   */
  @Transactional
  @Logged
  public RouteUploadResponse uploadGpx(
      GpsServiceType serviceType, byte[] gpxContent, RouteMeta meta) {
    Long userId = pedalonsContext.getUserId();
    // This method's transaction is open and its timeout runs: no second remote call for the user
    // id, the next token refresh fills it.
    convertIfStale(userId, pedalonsContext.getDomainId(), serviceType, false);

    // Get connection
    GpsServiceConnection connection =
        connectionRepository
            .findByUserAndService(userId, serviceType)
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));

    if (dropIfStale(connection, userId, serviceType)) {
      return new RouteUploadResponse(false, "Reconnect " + serviceType.name(), null);
    }

    RouteUploadResult result;
    String accessToken = encryptionService.decrypt(connection.getAccessTokenEncrypted());
    byte[] accessTokenSecret = connection.getAccessTokenSecretEncrypted();
    if (accessTokenSecret != null) {
      requireGarmin(serviceType);
      result =
          garminOAuth1Client.uploadRoute(
              accessToken, encryptionService.decrypt(accessTokenSecret), gpxContent, meta);
    } else {
      // Refresh token if needed
      if (connection.isTokenExpired() && connection.getRefreshTokenEncrypted() != null) {
        tokens.refresh(
            connection,
            credentialService
                .getCredentials(serviceType)
                .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED)));
        accessToken = encryptionService.decrypt(connection.getAccessTokenEncrypted());
      }
      result = getClient(serviceType).uploadRoute(accessToken, gpxContent, meta);
    }

    // Update last used
    connection.markUsed();
    connectionRepository.persist(connection);

    return new RouteUploadResponse(result.success(), result.message(), result.externalRouteId());
  }

  @Public
  public String getFrontendBaseUrl() {
    return domainResolver.getEffectiveBaseUrl();
  }
}

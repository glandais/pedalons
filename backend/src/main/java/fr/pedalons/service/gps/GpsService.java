package fr.pedalons.service.gps;

import fr.pedalons.common.TokenUtils;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.domain.gps.GpsOAuthState;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.route.Route;
import fr.pedalons.domain.user.User;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.GpsOAuthUrlResponse;
import fr.pedalons.dto.gps.response.GpsServiceConnectionDto;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.enums.GpsConnectOrigin;
import fr.pedalons.enums.GpsConnectReturn;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsServiceClient;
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

  @Inject WahooClient wahooClient;

  @Inject PedalonsQueryContext pedalonsContext;

  @Inject RouteService routeService;

  @Inject GpsRouteGpx routeGpx;

  @Inject GpsConnectionTokens tokens;

  @Inject GpsRouteSyncService routeSyncService;

  @Inject DomainGpsCredentialService credentialService;

  @Inject DomainResolver domainResolver;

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
   * Initiate OAuth flow for connecting a GPS service, the callback then sending the browser back to
   * {@code returnTo}. Returns the authorization URL to redirect the user to.
   *
   * @param browserBinding the secret given as a cookie to the browser that starts, which the
   *     callback must bring back; {@code null} when the mobile app starts, which then completes
   *     through {@link #completeFromApp} (docs/LEDGER_*.md SEC-47)
   */
  @Logged
  @Transactional
  public GpsOAuthUrlResponse initiateOAuth(
      GpsServiceType serviceType, GpsConnectReturn returnTo, @Nullable String browserBinding) {
    // Check if GPS service is configured for this domain
    if (!credentialService.isServiceAvailable(serviceType)) {
      throw new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
    }

    Long userId = pedalonsContext.getUserId();

    // Check if already connected. A connection whose tokens the service refuses (docs/LEDGER_*.md
    // API-120) may be authorized again: that is the reconnection both clients offer, and it keeps
    // the opt-in and the tracking rows.
    connectionRepository
        .findByUserAndService(userId, serviceType)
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
            returnTo,
            browserBinding != null ? TokenUtils.hashToken(browserBinding) : null));

    return new GpsOAuthUrlResponse(authUrl);
  }

  /** Where an OAuth callback goes back to: a page, of the site or of the app. */
  public record ReturnTarget(GpsConnectReturn page, GpsConnectOrigin origin) {
    /** The profile on the site: what a callback without a known state gets. */
    public static final ReturnTarget DEFAULT =
        new ReturnTarget(GpsConnectReturn.PROFILE, GpsConnectOrigin.WEB);
  }

  /**
   * Where the callback carrying {@code state} goes back to — read before {@link #handleCallback}
   * consumes the state, and for a refusal, which never reaches it. An unknown, expired or foreign
   * state gives the profile on the site, as does a page written before API-63.
   */
  @Transactional
  @Public
  public ReturnTarget findReturnTarget(String state) {
    Long domainId = pedalonsContext.getDomainId();
    return oauthStateRepository
        .findValidByState(state)
        .filter(s -> s.getDomainId().equals(domainId))
        .map(s ->
            new ReturnTarget(
                s.getReturnTo() != null ? s.getReturnTo() : GpsConnectReturn.PROFILE,
                s.getBrowserBindingHash() != null ? GpsConnectOrigin.WEB : GpsConnectOrigin.APP))
        .orElse(ReturnTarget.DEFAULT);
  }

  /**
   * Handle the OAuth callback of a connection started on the site: exchanges the code for tokens and
   * stores the connection.
   *
   * <p>The state alone proves nothing about who is calling: whoever starts a connection knows it,
   * and could have someone else authorize it, whose account at the service would then be linked to
   * theirs. The browser must bring back the cookie it was given at the start (docs/LEDGER_*.md
   * SEC-47). A connection started by the app has none and is always refused here.
   */
  @Transactional
  @Public
  public void handleCallback(
      GpsServiceType serviceType, String code, String state, @Nullable String browserBinding) {
    GpsOAuthState oauthState = findState(serviceType, state);
    String expected = oauthState.getBrowserBindingHash();
    if (expected == null
        || browserBinding == null
        || !TokenUtils.constantTimeEquals(TokenUtils.hashToken(browserBinding), expected)) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }
    connect(oauthState, code);
  }

  /**
   * Completes a connection started by the mobile app, with the code the callback handed back to it.
   * Only the account that started it may: the app that receives the code is on the device of the
   * person who authorized, so a link sent to someone else ends here (docs/LEDGER_*.md SEC-47).
   */
  @Transactional
  @Logged
  public void completeFromApp(GpsServiceType serviceType, String code, String state) {
    GpsOAuthState oauthState = findState(serviceType, state);
    if (oauthState.getBrowserBindingHash() != null
        || !oauthState.getUser().getId().equals(pedalonsContext.getUserId())) {
      throw new BusinessException(ErrorCode.GPS_INVALID_STATE);
    }
    connect(oauthState, code);
  }

  /** Exchanges the code for tokens and stores the connection. The state is single-use. */
  private void connect(GpsOAuthState oauthState, String code) {
    oauthStateRepository.delete(oauthState);
    GpsServiceType serviceType = oauthState.getServiceType();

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
   * Finds the pending authorization a callback refers to, and checks it belongs to this service and
   * domain.
   */
  private GpsOAuthState findState(GpsServiceType serviceType, String state) {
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
    record Resolved(Long routeId, Long connectionId) {}
    Resolved resolved =
        QuarkusTransaction.requiringNew()
            .call(() -> {
              Route route = routeService.get(teamSlug, routeSlug);
              GpsServiceConnection connection =
                  connectionRepository
                      .findByUserAndService(userId, serviceType)
                      .orElseThrow(
                          () -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));
              return new Resolved(route.getId(), connection.getId());
            });
    return routeSyncService.uploadManually(
        domainId, userId, resolved.connectionId(), resolved.routeId());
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

    // Get connection
    GpsServiceConnection connection =
        connectionRepository
            .findByUserAndService(userId, serviceType)
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONNECTED));

    // As for a route: the service refuses these tokens, only a reconnection helps.
    if (connection.getSyncReconnectRequiredAt() != null) {
      return new RouteUploadResponse(false, "Reconnect " + serviceType.name(), null);
    }

    // Refresh token if needed
    if (connection.isTokenExpired() && connection.getRefreshTokenEncrypted() != null) {
      tokens.refresh(
          connection,
          credentialService
              .getCredentials(serviceType)
              .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED)));
    }
    String accessToken = encryptionService.decrypt(connection.getAccessTokenEncrypted());
    RouteUploadResult result = getClient(serviceType).uploadRoute(accessToken, gpxContent, meta);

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

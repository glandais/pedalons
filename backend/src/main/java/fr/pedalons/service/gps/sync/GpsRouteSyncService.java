package fr.pedalons.service.gps.sync;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.common.exception.ConflictException;
import fr.pedalons.common.exception.ServiceUnavailableException;
import fr.pedalons.common.exception.TooManyRequestsException;
import fr.pedalons.domain.asset.Asset;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.error.ErrorCode;
import fr.pedalons.dto.gps.response.GpsServiceConnectionDto;
import fr.pedalons.dto.gps.response.RouteUploadResponse;
import fr.pedalons.enums.GpsAutoSyncState;
import fr.pedalons.enums.GpsRouteSyncState;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsCallResult;
import fr.pedalons.infrastructure.gps.GpsServiceClient;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.gps.RouteMeta;
import fr.pedalons.repository.gps.GpsRouteSyncRepository;
import fr.pedalons.repository.gps.GpsRouteSyncRepository.Claim;
import fr.pedalons.repository.gps.GpsRouteSyncRepository.ConnectionSummary;
import fr.pedalons.repository.gps.GpsRouteSyncRepository.Placed;
import fr.pedalons.repository.gps.GpsRouteSyncRepository.RouteRow;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.repository.route.RouteRepository;
import fr.pedalons.service.gps.DomainGpsCredentialService;
import fr.pedalons.service.gps.GpsConnectionRevocation;
import fr.pedalons.service.gps.GpsConnectionTokens;
import fr.pedalons.service.gps.GpsRouteGpx;
import fr.pedalons.service.gps.sync.GpsRouteSyncExecutor.Outcome;
import fr.pedalons.service.route.waypoint.AnchoredWaypoint;
import fr.pedalons.service.route.waypoint.WaypointExports;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.Callable;
import java.util.function.Supplier;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * What the rest of the backend asks of the route sync (docs/LEDGER_*.md API-120): the state shown
 * on the profile, the per-route state for a list of routes, the manual uploads (which go through
 * the same tracking rows), and the clean-up before a connection goes.
 *
 * <p>Every method takes the domain and the user explicitly, so that the account erasure job, which
 * runs outside any request, can use them too. None is {@code @Transactional}: those that call a
 * service do it between short transactions of their own, the others are single reads that work in
 * the caller's transaction or in an implicit one.
 */
@ApplicationScoped
public class GpsRouteSyncService {

  private static final Logger LOG = Logger.getLogger(GpsRouteSyncService.class);

  @Inject GpsRouteSyncRepository syncRepository;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject RouteRepository routeRepository;
  @Inject DomainGpsCredentialService credentialService;
  @Inject GpsConnectionTokens tokens;
  @Inject GpsConnectionRevocation revocation;
  @Inject GpsRouteGpx routeGpx;
  @Inject GpsRouteSyncExecutor executor;
  @Inject GpsRouteSyncPlanner planner;

  // ------------------------------------------------------------------ profile state

  /**
   * The automatic rows of each of these connections, aggregated: one grouped query for all of
   * them. A connection without any row maps to {@link ConnectionSummary#EMPTY}.
   */
  public Map<Long, ConnectionSummary> summaries(
      Long domainId, Collection<GpsServiceConnection> connections) {
    List<Long> ids = connections.stream().map(GpsServiceConnection::getId).toList();
    Map<Long, ConnectionSummary> found = syncRepository.summarize(domainId, ids);
    Map<Long, ConnectionSummary> result = new HashMap<>();
    for (Long id : ids) {
      result.put(id, found.getOrDefault(id, ConnectionSummary.EMPTY));
    }
    return result;
  }

  /** The connections as the profile shows them, their sync state resolved in one query. */
  public List<GpsServiceConnectionDto> toDtos(
      Long domainId, List<GpsServiceConnection> connections) {
    Map<Long, ConnectionSummary> summaries = summaries(domainId, connections);
    return connections.stream()
        .map(c -> {
          ConnectionSummary summary = summaries.get(c.getId());
          return GpsServiceConnectionDto.from(
              c, state(c, summary), summary.routeCount(), summary.lastSyncedAt());
        })
        .toList();
  }

  /** The state the profile shows for one connection. */
  public static GpsAutoSyncState state(GpsServiceConnection connection, ConnectionSummary summary) {
    if (!connection.isAutoSync()) {
      return GpsAutoSyncState.OFF;
    }
    if (connection.getSyncReconnectRequiredAt() != null) {
      return GpsAutoSyncState.RECONNECT_REQUIRED;
    }
    if (summary.failing()) {
      return GpsAutoSyncState.FAILING;
    }
    if (summary.pending()) {
      return GpsAutoSyncState.PENDING;
    }
    return GpsAutoSyncState.UP_TO_DATE;
  }

  // ------------------------------------------------------------------ per-route state

  /**
   * One route at one service.
   *
   * @param automatic the route sync holds it (at least one of the user's rides or trip stages uses
   *     it); false: a tracked manual upload only
   * @param state where it stands, the worst of the merged rows
   * @param externalRouteId its id at the service, null while not sent yet
   * @param syncedAt the last successful send
   * @param autoSync the user's connection to this service has the automatic sync switched on (any
   *     of the merged rows says so — in practice the one connection of that service)
   */
  public record RouteSyncStatus(
      Long routeId,
      GpsServiceType serviceType,
      boolean automatic,
      GpsRouteSyncState state,
      @Nullable String externalRouteId,
      @Nullable Instant syncedAt,
      boolean autoSync) {}

  /**
   * Where each of these routes stands at each of the user's services, in at most two queries
   * whatever the number of routes (the second, the routes' current GPX, only when a manual upload
   * is among the rows or the sync is off) — for a list of rides, trip stages or routes that shows it
   * ({@code DeviceRegisteredGroupDto.syncStatuses}, docs/LEDGER_*.md API-121; {@code
   * GpsSyncLookup}) without a query per row. A route that is nowhere is absent; several rows of the
   * same route and service (two rides or stages on the same route, a manual upload) merge into one
   * status: automatic if any is, the worst state, the latest send. See {@link #routeState} for what each row says.
   */
  public Map<Long, List<RouteSyncStatus>> findRouteStatuses(
      Long domainId, Long userId, Collection<Long> routeIds) {
    List<RouteRow> rows = syncRepository.findByUserAndRoutes(domainId, userId, routeIds);
    boolean syncing = planner.isEnabled();
    // The routes' current GPX, for the rows nothing keeps up to date: the manual uploads, and every
    // row while the sync is off. One more query, only when such a row is there.
    List<Long> unmanaged =
        rows.stream()
            .filter(r -> !(syncing && r.automatic()))
            .map(RouteRow::routeId)
            .distinct()
            .toList();
    Map<Long, Long> contentKeys = syncRepository.findGpxContentKeys(domainId, unmanaged);
    Map<Long, Map<GpsServiceType, RouteSyncStatus>> merged = new HashMap<>();
    for (RouteRow row : rows) {
      GpsRouteSyncState state = routeState(row, syncing, contentKeys.get(row.routeId()));
      if (state == null) {
        continue;
      }
      RouteSyncStatus status =
          new RouteSyncStatus(
              row.routeId(),
              row.serviceType(),
              row.automatic(),
              state,
              row.externalRouteId(),
              row.syncedAt(),
              row.autoSync());
      merged
          .computeIfAbsent(row.routeId(), k -> new EnumMap<>(GpsServiceType.class))
          .merge(row.serviceType(), status, GpsRouteSyncService::merge);
    }
    Map<Long, List<RouteSyncStatus>> result = new HashMap<>();
    merged.forEach((routeId, byService) -> result.put(routeId, List.copyOf(byService.values())));
    return result;
  }

  /**
   * The state of one row, or null when it says nothing reliable about the route at the service.
   *
   * <p>An automatic row while the sync runs: its desired hash is the planner's, kept current every
   * minute, so it is compared as is. Any other row — a manual upload, which nothing ever updates,
   * or an automatic one while the sync is off ({@code pedalons.gps-sync.enabled}, its planner and
   * worker stopped) — promises no update: what was sent is compared with the route's current GPX
   * ({@link GpsSyncNames#hash} of it under the name sent), OUTDATED when they differ, and an
   * automatic row never sent says nothing.
   *
   * @param syncing the sync is on
   * @param currentGpxContentKey the content key of the route's current GPX, looked up for unmanaged rows only
   */
  static @Nullable GpsRouteSyncState routeState(
      RouteRow row, boolean syncing, @Nullable Long currentGpxContentKey) {
    if (row.reconnectRequired()) {
      return GpsRouteSyncState.RECONNECT_REQUIRED;
    }
    if (syncing && row.automatic()) {
      if (row.attempts() > 0) {
        return GpsRouteSyncState.FAILING;
      }
      if (row.externalRouteId() == null
          || row.desiredHash() == null
          || !row.desiredHash().equals(row.syncedHash())) {
        return GpsRouteSyncState.PENDING;
      }
      return GpsRouteSyncState.SENT;
    }
    if (row.externalRouteId() == null || row.syncedHash() == null) {
      return null;
    }
    // No GPX left on the route (or no name recorded): nothing to compare with, what was sent
    // stands.
    if (currentGpxContentKey == null || row.desiredName() == null) {
      return GpsRouteSyncState.SENT;
    }
    return GpsSyncNames.hash(currentGpxContentKey, row.desiredName()).equals(row.syncedHash())
        ? GpsRouteSyncState.SENT
        : GpsRouteSyncState.OUTDATED;
  }

  private static RouteSyncStatus merge(RouteSyncStatus a, RouteSyncStatus b) {
    GpsRouteSyncState state = a.state().compareTo(b.state()) >= 0 ? a.state() : b.state();
    Instant syncedAt =
        a.syncedAt() == null
            ? b.syncedAt()
            : b.syncedAt() == null || a.syncedAt().isAfter(b.syncedAt())
                ? a.syncedAt()
                : b.syncedAt();
    String externalId = a.externalRouteId() != null ? a.externalRouteId() : b.externalRouteId();
    return new RouteSyncStatus(
        a.routeId(),
        a.serviceType(),
        a.automatic() || b.automatic(),
        state,
        externalId,
        syncedAt,
        a.autoSync() || b.autoSync());
  }

  // ------------------------------------------------------------------ manual uploads

  /**
   * A manual upload of {@code routeId} to the connection (web, mobile, Karoo — {@code
   * GpsService#uploadRoute}), through the same tracking rows as the sync, so that the same route is
   * never stacked twice at the service:
   *
   * <ol>
   *   <li>an automatic row already desires this route: the worker's own step runs on it now (an
   *       update of the route at the service, or its creation), under the row's lease and the sync's
   *       name (date, group, route), not the route's own (docs/LEDGER_*.md API-125) — and if the
   *       worker holds it at this very moment, nothing is sent: it is on its way;
   *   <li>otherwise the manual upload already recorded for this route is updated in place ({@code
   *       PUT}, created again if the user deleted it at the service), or a new one is created and
   *       recorded.
   * </ol>
   *
   * <p>A recorded manual upload is never placed under automatic management by itself, whatever the
   * opt-in: Pédalons neither updates nor deletes it on its own. Only when the sync is on and a ride
   * or a trip stage the member is registered in uses that route does its row take it over (the worker updates it
   * rather than creating a copy, {@link GpsRouteSyncRepository#takeManual}); from then on it lives
   * and goes with the ride or the stage, like any automatic route.
   *
   * <p>The service's refusals are read as the sync reads them (docs/LEDGER_*.md API-126): a 401
   * is worth one token refresh and a replay; a 401 after it, or Garmin's 412, marks the connection
   * as needing a reconnection, except that Garmin refusing the refresh too deletes it ({@link
   * GpsConnectionRevocation}); a 429 pauses it until its {@code Retry-After}. Both stops hold for
   * the manual uploads too, which are refused without calling the service until a reconnection, or
   * the end of the pause. A failure is thrown, never returned: {@link
   * ErrorCode#GPS_RECONNECT_REQUIRED} (409), {@link ErrorCode#GPS_RATE_LIMITED} (429, {@code
   * Retry-After}), {@link ErrorCode#GPS_UPLOAD_FAILED} (503) for anything else.
   *
   * <p>No transaction around: the caller resolved the route (access checked) and the connection.
   */
  public RouteUploadResponse uploadManually(
      Long domainId, Long userId, Long connectionId, Long routeId) {
    refuseIfBlocked(connectionId);
    Optional<Long> automatic =
        tx(() ->
            syncRepository.findAutoForRoute(domainId, connectionId, routeId).map(s -> s.getId()));
    try {
      return automatic.isPresent()
          ? syncAutomaticNow(automatic.get(), connectionId)
          : uploadTracked(domainId, userId, connectionId, routeId);
    } finally {
      markUsed(connectionId);
    }
  }

  /**
   * As {@link #uploadManually}, for a GPX that belongs to no route — a preview of the GPX tools
   * (docs/LEDGER_*.md API-235): the same stops, the same reading of the service's refusals, the same
   * errors. Always a creation: nothing records what was sent, so there is nothing to update.
   */
  public RouteUploadResponse uploadFileManually(
      Long domainId, Long connectionId, byte[] gpx, RouteMeta meta) {
    refuseIfBlocked(connectionId);
    try {
      Manual manual = prepare(connectionId, () -> prepareFile(domainId, connectionId, gpx, meta));
      GpsCallResult.Ok ok = sendOrThrow(domainId, connectionId, manual);
      return new RouteUploadResponse(true, null, ok.externalId());
    } finally {
      markUsed(connectionId);
    }
  }

  private void refuseIfBlocked(Long connectionId) {
    Blocks blocks =
        tx(() -> {
          GpsServiceConnection connection = connectionRepository.findById(connectionId);
          return connection == null
              ? new Blocks(null, null)
              : new Blocks(
                  connection.getSyncReconnectRequiredAt(), connection.getSyncPausedUntil());
        });
    blocks.refuse(Instant.now());
  }

  private void markUsed(Long connectionId) {
    tx(() -> {
      GpsServiceConnection connection = connectionRepository.findById(connectionId);
      if (connection != null) {
        connection.markUsed();
      }
      return null;
    });
  }

  /** The connection's stops, as the sync left them. */
  private record Blocks(@Nullable Instant reconnectRequiredAt, @Nullable Instant pausedUntil) {

    void refuse(Instant now) {
      if (reconnectRequiredAt != null) {
        throw reconnectRequired();
      }
      if (pausedUntil != null && pausedUntil.isAfter(now)) {
        throw rateLimited(pausedUntil);
      }
    }
  }

  private RouteUploadResponse syncAutomaticNow(Long rowId, Long connectionId) {
    Instant now = Instant.now();
    Instant lease = GpsRouteSyncExecutor.leaseEnd(now);
    boolean claimed = tx(() -> syncRepository.claimOne(rowId, now, lease));
    List<Claim> claims =
        claimed ? tx(() -> syncRepository.findClaims(List.of(rowId), lease)) : List.of();
    if (claims.isEmpty()) {
      String externalId =
          tx(() ->
              Optional.ofNullable(syncRepository.findById(rowId))
                  .map(s -> s.getExternalRouteId())
                  .orElse(null));
      return new RouteUploadResponse(true, "Automatic sync in progress", externalId);
    }
    // The executor has already marked the connection or paused it, as for any step of the sync.
    Outcome outcome = executor.process(claims.getFirst());
    if (outcome.success()) {
      return new RouteUploadResponse(true, null, outcome.externalRouteId());
    }
    throw switch (outcome.error()) {
      case UNAUTHORIZED, PERMISSION_REVOKED -> reconnectRequired();
      case RATE_LIMITED -> rateLimited(pausedUntil(connectionId));
      case NOT_CONFIGURED -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED);
      case ROUTE_UNAVAILABLE -> new BusinessException(ErrorCode.GPX_NOT_FOUND);
      case SERVICE_ERROR -> uploadFailed();
      case null -> uploadFailed();
    };
  }

  private record Manual(
      GpsServiceType serviceType,
      GpsServiceClient client,
      GpsAuth auth,
      byte[] usedToken,
      byte[] gpx,
      RouteMeta meta,
      /** Null for a file that belongs to no route: nothing is recorded about it. */
      @Nullable String hash,
      @Nullable String externalId) {}

  private RouteUploadResponse uploadTracked(
      Long domainId, Long userId, Long connectionId, Long routeId) {
    Manual manual = prepare(connectionId, () -> prepareManual(domainId, connectionId, routeId));
    GpsCallResult.Ok ok = sendOrThrow(domainId, connectionId, manual);
    String sent = ok.externalId() != null ? ok.externalId() : manual.externalId();
    if (sent != null) {
      tx(() -> {
        syncRepository.upsertManual(
            domainId,
            userId,
            connectionId,
            routeId,
            manual.meta().name(),
            Objects.requireNonNull(manual.hash()),
            sent,
            Instant.now());
        return null;
      });
    }
    return new RouteUploadResponse(true, null, sent);
  }

  private Manual prepare(Long connectionId, Supplier<Manual> preparation) {
    try {
      return tx(preparation::get);
    } catch (RuntimeException e) {
      if (GpsTokenRefusedException.isCausedBy(e)) {
        // The refresh of an expired token was refused: access revoked at the service.
        throw markReconnectRequired(connectionId, "token refresh refused");
      }
      throw e;
    }
  }

  /** The call, replayed once after a 401 with a fresh token; any refusal is recorded and thrown. */
  private GpsCallResult.Ok sendOrThrow(Long domainId, Long connectionId, Manual manual) {
    GpsCallResult result = send(manual, manual.auth());
    if (result instanceof GpsCallResult.Unauthorized) {
      GpsAuth refreshed = refreshAfter401(domainId, connectionId, manual);
      if (refreshed != null) {
        result = send(manual, refreshed);
      }
    }
    return switch (result) {
      case GpsCallResult.Ok ok -> ok;
      case GpsCallResult.Unauthorized u -> throw markReconnectRequired(connectionId, "401");
      case GpsCallResult.PermissionRevoked p -> throw markReconnectRequired(connectionId, "412");
      case GpsCallResult.RateLimited rl -> {
        tx(() -> connectionRepository.pauseSync(connectionId, rl.retryAt()));
        LOG.infof("Manual upload: connection %d paused until %s (429)", connectionId, rl.retryAt());
        throw rateLimited(rl.retryAt());
      }
      case GpsCallResult.NotFound n -> {
        LOG.infof("Manual upload to connection %d failed: 404 on creation", connectionId);
        throw uploadFailed();
      }
      case GpsCallResult.Failed f -> {
        LOG.infof("Manual upload to connection %d failed: %s", connectionId, f);
        throw uploadFailed();
      }
    };
  }

  /**
   * An update of the route recorded, created again if gone, or replaced when Hammerhead refuses an
   * update that leaves the track as it is (docs/LEDGER_*.md API-262); or a creation.
   */
  private static GpsCallResult send(Manual manual, GpsAuth auth) {
    RouteMeta meta = manual.meta();
    try {
      String externalId = manual.externalId();
      if (externalId != null) {
        GpsCallResult result = manual.client().updateRoute(auth, externalId, manual.gpx(), meta);
        if (GpsCallResult.refusesUnchangedUpdate(manual.serviceType(), result)) {
          GpsCallResult deleted = manual.client().deleteRoute(auth, externalId);
          if (deleted instanceof GpsCallResult.RateLimited
              || deleted instanceof GpsCallResult.Unauthorized) {
            return deleted;
          }
          LOG.infof(
              "Manual upload: %s refused the update (%s), route replaced (delete: %s)",
              manual.serviceType(), result, deleted);
        } else if (!(result instanceof GpsCallResult.NotFound)) {
          return result;
        }
      }
      return manual.client().createRoute(auth, manual.gpx(), meta);
    } catch (RuntimeException e) {
      LOG.warnf(e, "Manual upload to %s failed", manual.serviceType());
      return new GpsCallResult.Failed(0, e.getMessage() != null ? e.getMessage() : "error");
    }
  }

  /** As the sync does after a 401: a fresh token, or null when none can be had. */
  private @Nullable GpsAuth refreshAfter401(Long domainId, Long connectionId, Manual manual) {
    try {
      return tx(() -> {
        GpsServiceConnection connection = connectionRepository.findById(connectionId);
        if (connection == null) {
          return null;
        }
        Optional<DomainGpsCredential> credential =
            credentialService.getCredentials(domainId, manual.serviceType());
        return credential.isEmpty()
            ? null
            : tokens.forceRefresh(connection, credential.get(), manual.usedToken());
      });
    } catch (RuntimeException e) {
      LOG.infof(
          "Manual upload: token refresh of connection %d failed (%s)",
          connectionId, e.getMessage());
      if (GpsTokenRefusedException.isCausedBy(e)
          && GpsConnectionRevocation.appliesTo(manual.serviceType())) {
        tx(() -> revocation.delete(connectionId, manual.usedToken()));
        throw reconnectRequired();
      }
      return null;
    }
  }

  private Manual prepareManual(Long domainId, Long connectionId, Long routeId) {
    GpsServiceConnection connection = connectionRepository.findById(connectionId);
    Route route = routeRepository.findById(routeId);
    if (connection == null || route == null) {
      throw new IllegalStateException("Connection or route vanished during the upload");
    }
    DomainGpsCredential credential =
        credentialService
            .getCredentials(domainId, connection.getServiceType())
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED));
    Asset asset =
        GpsRouteGpx.pick(route).orElseThrow(() -> new BusinessException(ErrorCode.GPX_NOT_FOUND));
    String name = route.getName();
    String externalId =
        syncRepository
            .findManual(domainId, connectionId, routeId)
            .map(s -> s.getExternalRouteId())
            .orElse(null);
    GpsAuth auth = tokens.auth(connection, credential);
    return new Manual(
        connection.getServiceType(),
        tokens.client(connection.getServiceType()),
        auth,
        connection.getAccessTokenEncrypted(),
        routeGpx.read(asset),
        new RouteMeta(
            name,
            null,
            WaypointExports.coursePoints(AnchoredWaypoint.fromRows(route.getWaypoints())),
            route.getSurfaceType()),
        GpsSyncNames.hash(GpsSyncNames.contentKey(asset.getId(), asset.getContentRevision()), name),
        externalId);
  }

  private Manual prepareFile(Long domainId, Long connectionId, byte[] gpx, RouteMeta meta) {
    GpsServiceConnection connection = connectionRepository.findById(connectionId);
    if (connection == null) {
      throw new IllegalStateException("Connection vanished during the upload");
    }
    DomainGpsCredential credential =
        credentialService
            .getCredentials(domainId, connection.getServiceType())
            .orElseThrow(() -> new BusinessException(ErrorCode.GPS_SERVICE_NOT_CONFIGURED));
    return new Manual(
        connection.getServiceType(),
        tokens.client(connection.getServiceType()),
        tokens.auth(connection, credential),
        connection.getAccessTokenEncrypted(),
        gpx,
        meta,
        null,
        null);
  }

  /** Stops the connection until a reconnection, as the sync does; the error to throw. */
  private ConflictException markReconnectRequired(Long connectionId, String why) {
    tx(() -> connectionRepository.markSyncReconnectRequired(connectionId, Instant.now()));
    LOG.infof("Manual upload: connection %d needs a reconnection (%s)", connectionId, why);
    return reconnectRequired();
  }

  private @Nullable Instant pausedUntil(Long connectionId) {
    return tx(() ->
        Optional.ofNullable(connectionRepository.findById(connectionId))
            .map(GpsServiceConnection::getSyncPausedUntil)
            .orElse(null));
  }

  private static ConflictException reconnectRequired() {
    return new ConflictException(ErrorCode.GPS_RECONNECT_REQUIRED);
  }

  /** {@code until} null or past: the service's default pause. */
  private static TooManyRequestsException rateLimited(@Nullable Instant until) {
    Instant now = Instant.now();
    long seconds =
        until != null && until.isAfter(now)
            ? Duration.between(now, until).toSeconds() + 1
            : GpsCallResult.DEFAULT_RATE_LIMIT_PAUSE.toSeconds();
    return new TooManyRequestsException(ErrorCode.GPS_RATE_LIMITED, seconds);
  }

  private static ServiceUnavailableException uploadFailed() {
    return new ServiceUnavailableException(ErrorCode.GPS_UPLOAD_FAILED);
  }

  // ------------------------------------------------------------------ clean-up

  private record Cleanup(GpsServiceClient client, GpsAuth auth, List<Placed> placed) {}

  /**
   * Removes from the service, as far as it can, the routes the sync placed there for this
   * connection — before the connection goes (disconnection, account erasure), while its tokens are
   * still there (D9). One {@code DELETE} per automatic row, a dozen at most (the 7-day window); a
   * failure is logged and ignored, it never blocks what follows. Manual uploads stay at the
   * service, as they always did. A row a worker holds at this moment is skipped: the accepted race
   * of the plan (§4.6).
   *
   * <p>To be called with no transaction open: it calls the service.
   *
   * @return how many routes were removed
   */
  public int removeAutoSyncedRoutes(Long domainId, Long connectionId) {
    return removeAutoSyncedRoutes(domainId, connectionId, null);
  }

  /**
   * {@link #removeAutoSyncedRoutes(Long, Long)}, giving up on the routes left once {@code deadline}
   * has passed (null for none): an account erasure bounds what it waits for.
   */
  public int removeAutoSyncedRoutes(Long domainId, Long connectionId, @Nullable Instant deadline) {
    Optional<Cleanup> cleanup;
    try {
      cleanup = tx(() -> prepareCleanup(domainId, connectionId));
    } catch (RuntimeException e) {
      LOG.warnf("Route clean-up of connection %d skipped: %s", connectionId, e.getMessage());
      return 0;
    }
    if (cleanup.isEmpty()) {
      return 0;
    }
    int removed = 0;
    for (Placed placed : cleanup.get().placed()) {
      if (deadline != null && Instant.now().isAfter(deadline)) {
        LOG.infof("Route clean-up of connection %d stopped at its deadline", connectionId);
        break;
      }
      try {
        GpsCallResult result =
            cleanup.get().client().deleteRoute(cleanup.get().auth(), placed.externalRouteId());
        if (result instanceof GpsCallResult.Ok || result instanceof GpsCallResult.NotFound) {
          removed++;
        } else {
          LOG.infof(
              "Route %s of connection %d not removed: %s",
              placed.externalRouteId(), connectionId, result);
        }
      } catch (RuntimeException e) {
        LOG.infof(
            "Route %s of connection %d not removed: %s",
            placed.externalRouteId(), connectionId, e.getMessage());
      }
    }
    return removed;
  }

  /** {@link #deregisterUser(Long, Long, Instant)} with no deadline. */
  public void deregisterUser(Long domainId, Long connectionId) {
    deregisterUser(domainId, connectionId, null);
  }

  /**
   * Garmin: deregisters the member at the service before their connection goes (docs/LEDGER_*.md
   * API-61), with the connection's own authorization (an expired token
   * refreshed first). Other services: nothing. Skipped once {@code deadline} (null for none)
   * has passed: an account erasure bounds what it waits for. <b>No transaction open</b> around the
   * call; best effort, every failure logged and ignored.
   */
  public void deregisterUser(Long domainId, Long connectionId, @Nullable Instant deadline) {
    try {
      if (deadline != null && Instant.now().isAfter(deadline)) {
        LOG.infof("Deregistration of connection %d skipped: past its deadline", connectionId);
        return;
      }
      Optional<Cleanup> target =
          tx(() -> {
            GpsServiceConnection connection = connectionRepository.findById(connectionId);
            if (connection == null || connection.getServiceType() != GpsServiceType.GARMIN) {
              return Optional.<Cleanup>empty();
            }
            Optional<DomainGpsCredential> credential =
                credentialService.getCredentials(domainId, connection.getServiceType());
            if (credential.isEmpty()) {
              return Optional.<Cleanup>empty();
            }
            GpsAuth auth = tokens.auth(connection, credential.get());
            return Optional.of(
                new Cleanup(tokens.client(connection.getServiceType()), auth, List.of()));
          });
      if (deadline != null && Instant.now().isAfter(deadline)) {
        LOG.infof("Deregistration of connection %d skipped: past its deadline", connectionId);
        return;
      }
      target.ifPresent(t -> t.client().deregisterUser(t.auth()));
    } catch (RuntimeException e) {
      LOG.warnf("Deregistration of connection %d skipped: %s", connectionId, e.getMessage());
    }
  }

  private Optional<Cleanup> prepareCleanup(Long domainId, Long connectionId) {
    List<Placed> placed =
        new ArrayList<>(
            syncRepository.findPlacedByConnection(domainId, connectionId, Instant.now()));
    if (placed.isEmpty()) {
      return Optional.empty();
    }
    GpsServiceConnection connection = connectionRepository.findById(connectionId);
    if (connection == null) {
      return Optional.empty();
    }
    Optional<DomainGpsCredential> credential =
        credentialService.getCredentials(domainId, connection.getServiceType());
    if (credential.isEmpty()) {
      return Optional.empty();
    }
    GpsAuth auth = tokens.auth(connection, credential.get());
    return Optional.of(new Cleanup(tokens.client(connection.getServiceType()), auth, placed));
  }

  private static <T> T tx(Callable<T> work) {
    return QuarkusTransaction.requiringNew().call(work);
  }
}

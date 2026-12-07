package fr.pedalons.service.gps;

import fr.pedalons.common.exception.BadRequestException;
import fr.pedalons.domain.gps.DomainGpsCredential;
import fr.pedalons.domain.gps.GpsServiceConnection;
import fr.pedalons.enums.GpsServiceType;
import fr.pedalons.infrastructure.gps.GarminClient;
import fr.pedalons.infrastructure.gps.GarminPermissions;
import fr.pedalons.infrastructure.gps.GpsAuth;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.infrastructure.json.ExternalJson;
import fr.pedalons.repository.gps.GpsRouteSyncRepository;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import fr.pedalons.service.security.DomainResolver;
import fr.pedalons.service.security.annotation.Public;
import io.quarkus.narayana.jta.QuarkusTransaction;
import jakarta.annotation.PreDestroy;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.Callable;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

/**
 * Garmin's notices that a member withdrew the authorization or changed its permissions
 * (docs/LEDGER_*.md API-252).
 *
 * <p>Garmin signs nothing, and its user ids are the same for every partner: a notice proves
 * nothing. It is only a reason to <b>ask Garmin</b>, with the member's own token, what they still
 * allow. A forged one changes nothing, and neither does one that arrives after the member
 * reconnected. Garmin wants a quick answer, so the question is asked after it, one connection at a
 * time; one lost to a restart is made up for by the next send, which Garmin refuses.
 */
@ApplicationScoped
public class GarminWebhookService {

  private static final Logger LOG = Logger.getLogger(GarminWebhookService.class);

  static final String DEREGISTRATIONS = "deregistrations";

  /** Garmin's documents name the notice both ways. */
  static final List<String> PERMISSION_CHANGES =
      List.of("userPermissionsChange", "userPermissions");

  /** More than Garmin groups in one notice, and a bound on the query of an anonymous call. */
  static final int MAX_USERS = 500;

  @Inject DomainResolver domainResolver;
  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject GpsRouteSyncRepository routeSyncRepository;
  @Inject DomainGpsCredentialService credentialService;
  @Inject GpsConnectionTokens tokens;
  @Inject GpsConnectionRevocation revocation;
  @Inject GarminClient garminClient;
  @Inject @ExternalJson ObjectMapper objectMapper;

  private final ExecutorService executor =
      Executors.newSingleThreadExecutor(Thread.ofVirtual().name("garmin-webhook").factory());

  /** Waiting checks: a notice repeated meanwhile adds none. */
  private final Set<Check> waiting = ConcurrentHashMap.newKeySet();

  /**
   * @param deregistered Garmin says the authorization is withdrawn, not only changed
   */
  record Check(Long domainId, Long connectionId, boolean deregistered) {}

  @PreDestroy
  void stop() {
    executor.shutdownNow();
  }

  /** Reads a notice and plans the checks it calls for. Other notices and unknown users: ignored. */
  @Public
  public void receive(@Nullable String body) {
    for (Check check : checks(domainResolver.getDomainId(), body)) {
      if (waiting.add(check)) {
        executor.execute(() -> {
          waiting.remove(check);
          try {
            run(check);
          } catch (RuntimeException e) {
            LOG.warnf(e, "Garmin notice: connection %d not checked", check.connectionId());
          }
        });
      }
    }
  }

  List<Check> checks(Long domainId, @Nullable String body) {
    if (body == null) {
      throw new BadRequestException();
    }
    JsonNode root;
    try {
      root = objectMapper.readTree(body);
    } catch (JacksonException e) {
      throw new BadRequestException();
    }
    Set<String> deregistered = new HashSet<>();
    addUserIds(root, DEREGISTRATIONS, deregistered);
    Set<String> users = new HashSet<>(deregistered);
    PERMISSION_CHANGES.forEach(key -> addUserIds(root, key, users));
    if (users.isEmpty()) {
      return List.of();
    }
    return tx(() ->
        connectionRepository.findByExternalUsers(domainId, GpsServiceType.GARMIN, users).stream()
            .map(c -> new Check(domainId, c.getId(), deregistered.contains(c.getExternalUserId())))
            .toList());
  }

  private static void addUserIds(JsonNode root, String key, Set<String> ids) {
    for (JsonNode notice : root.path(key)) {
      JsonNode userId = notice.path("userId");
      if (userId.isString() && ids.size() < MAX_USERS) {
        ids.add(userId.asString());
      }
    }
  }

  private record Authorized(GpsAuth auth, byte[] token) {}

  /** Asks Garmin what the member still allows, and aligns the connection. */
  void run(Check check) {
    Long id = check.connectionId();
    // What a refused refresh is compared with: a token replaced meanwhile is not the one refused.
    byte[] stored =
        tx(() -> {
          GpsServiceConnection connection = connectionRepository.findById(id);
          return connection == null ? null : connection.getAccessTokenEncrypted();
        });
    if (stored == null) {
      return;
    }
    Authorized authorized;
    try {
      authorized = authorize(check, null);
    } catch (RuntimeException e) {
      if (!GpsTokenRefusedException.isCausedBy(e)) {
        throw e;
      }
      withdrawn(check, stored, check.deregistered());
      return;
    }
    if (authorized == null) {
      return;
    }
    GarminPermissions permissions = garminClient.fetchPermissions(authorized.auth());
    if (permissions instanceof GarminPermissions.Unauthorized) {
      byte[] refused = authorized.token();
      try {
        authorized = authorize(check, refused);
      } catch (RuntimeException e) {
        if (!GpsTokenRefusedException.isCausedBy(e)) {
          throw e;
        }
        withdrawn(check, refused, true);
        return;
      }
      if (authorized == null) {
        return;
      }
      permissions = garminClient.fetchPermissions(authorized.auth());
    }
    switch (permissions) {
      case GarminPermissions.Unauthorized u ->
          withdrawn(check, authorized.token(), check.deregistered());
      case GarminPermissions.Granted g when g.courseImport() -> lift(id);
      case GarminPermissions.Granted g -> markReconnectRequired(id);
      case GarminPermissions.Unknown u ->
          LOG.warnf("Garmin notice: permissions of connection %d unknown", id);
    }
  }

  /**
   * The connection's authorization; a fresh one when {@code refused} is the token Garmin just
   * refused. Null when the connection or the domain's credential is gone.
   */
  private @Nullable Authorized authorize(Check check, byte @Nullable [] refused) {
    return tx(() -> {
      GpsServiceConnection connection = connectionRepository.findById(check.connectionId());
      Optional<DomainGpsCredential> credential =
          credentialService.getCredentials(check.domainId(), GpsServiceType.GARMIN);
      if (connection == null || credential.isEmpty()) {
        return null;
      }
      GpsAuth auth =
          refused == null
              ? tokens.auth(connection, credential.get())
              : tokens.forceRefresh(connection, credential.get(), refused);
      return auth == null ? null : new Authorized(auth, connection.getAccessTokenEncrypted());
    });
  }

  /** @param proven two signs agree ({@link GpsConnectionRevocation}) */
  private void withdrawn(Check check, byte[] refusedToken, boolean proven) {
    if (proven) {
      tx(() -> revocation.delete(check.connectionId(), refusedToken));
    } else {
      markReconnectRequired(check.connectionId());
    }
  }

  private void markReconnectRequired(Long connectionId) {
    tx(() -> connectionRepository.markSyncReconnectRequired(connectionId, Instant.now()));
    LOG.infof("Garmin notice: connection %d needs a reconnection", connectionId);
  }

  /** The permission is back: a connection stopped for its absence starts again by itself. */
  private void lift(Long connectionId) {
    tx(() -> {
      GpsServiceConnection connection = connectionRepository.findById(connectionId);
      if (connection != null && connection.getSyncReconnectRequiredAt() != null) {
        connectionRepository.clearSyncBlocks(connectionId);
        routeSyncRepository.resetAttempts(connectionId, Instant.now());
        LOG.infof("Garmin notice: connection %d works again", connectionId);
      }
      return null;
    });
  }

  private static <T> T tx(Callable<T> work) {
    return QuarkusTransaction.requiringNew().call(work);
  }
}

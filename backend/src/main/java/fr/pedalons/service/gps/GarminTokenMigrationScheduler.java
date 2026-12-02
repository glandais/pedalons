package fr.pedalons.service.gps;

import fr.pedalons.infrastructure.gps.GpsRateLimitedException;
import fr.pedalons.infrastructure.gps.GpsTokenRefusedException;
import fr.pedalons.repository.gps.GpsServiceConnectionRepository;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Converts the Garmin connections still on OAuth 1.0a, of every domain whose Garmin credential has
 * switched to OAuth 2.0 and kept its consumer secret (docs/LEDGER_*.md API-61): Garmin retires
 * OAuth 1.0a on 2026-12-31, and a member who never uploads a route would otherwise be left on a
 * dead token.
 *
 * <p>A bounded number a minute (Garmin's limit on the exchange is 200 a minute), each in its own
 * transaction. Safe beside another backend: the conversion locks the row and re-reads it, so
 * whoever comes second waits, then finds it converted and does nothing. When nothing is left a run
 * costs one query.
 *
 * <p><b>A refused token is not dropped here</b>: the member's connection is marked as to
 * reconnect (like the route sync does) — but only in a domain where an exchange already succeeded
 * ({@link GarminTokenMigration#isExchangeProven}). A wrong consumer secret, or a partner
 * application Garmin has not converted yet, is refused exactly like a revoked token, and marking
 * would cost every member a reconnection. Before any success, refusals are only counted: {@value
 * #BREAKER_THRESHOLD} of them in a domain trip a circuit breaker that marks nothing, logs an error
 * naming the domain and pauses the job for a while. A failure that may pass (5xx, I/O) leaves the
 * connection alone and is not retried for a while, so that a few such rows do not starve the
 * others; a 429 ends the run and pauses the job.
 */
@ApplicationScoped
public class GarminTokenMigrationScheduler {

  private static final Logger LOG = Logger.getLogger(GarminTokenMigrationScheduler.class);

  /** Before a connection whose conversion failed in passing is tried again. */
  private static final Duration RETRY_AFTER = Duration.ofMinutes(15);

  /** Without any attempt after a 429. */
  private static final Duration RATE_LIMIT_PAUSE = Duration.ofMinutes(2);

  /** Refusals in a domain with no success yet that trip the circuit breaker. */
  static final int BREAKER_THRESHOLD = 5;

  /** Without any attempt once the circuit breaker tripped. */
  private static final Duration BREAKER_PAUSE = Duration.ofMinutes(30);

  /**
   * Before a connection refused in a domain with no success yet is tried again: longer than the
   * pause, so that the next runs move on to other connections instead of the same refused ones.
   */
  private static final Duration UNPROVEN_RETRY_AFTER = Duration.ofHours(2);

  @ConfigProperty(name = "pedalons.gps.garmin-migration.enabled", defaultValue = "true")
  boolean enabled;

  @ConfigProperty(name = "pedalons.gps.garmin-migration.per-run", defaultValue = "50")
  int perRun;

  @Inject GpsServiceConnectionRepository connectionRepository;
  @Inject GarminTokenMigration migration;

  private final Map<Long, Instant> retryNotBefore = new ConcurrentHashMap<>();
  private volatile Instant pausedUntil = Instant.EPOCH;

  /** What became of one connection. */
  private enum Outcome {
    CONVERTED,
    SKIPPED,
    REFUSED,
    REFUSED_UNPROVEN,
    FAILED,
    RATE_LIMITED
  }

  /**
   * Counts of one pass; {@code rateLimited} also when the job is still paused, {@code
   * breakerTripped} only for the run that tripped the circuit breaker.
   */
  public record Report(
      int converted, int refused, int failed, boolean rateLimited, boolean breakerTripped) {}

  @Scheduled(
      every = "1m",
      delayed = "1m",
      concurrentExecution = Scheduled.ConcurrentExecution.SKIP,
      identity = "garmin-token-migration")
  void run() {
    if (!enabled || perRun <= 0) {
      return;
    }
    try {
      pass(perRun, Instant.now());
    } catch (RuntimeException e) {
      LOG.error("Garmin token migration failed", e);
    }
  }

  /** One connection's outcome, and its domain when the credential was refused. */
  private record Result(Outcome outcome, Long domainId) {
    static Result of(Outcome outcome) {
      return new Result(outcome, null);
    }
  }

  /** One pass of at most {@code limit} connections. Public for the tests. */
  public Report pass(int limit, Instant now) {
    if (now.isBefore(pausedUntil)) {
      return new Report(0, 0, 0, true, false);
    }
    retryNotBefore.values().removeIf(now::isAfter);
    Set<Long> skip = Set.copyOf(retryNotBefore.keySet());
    List<Long> ids =
        QuarkusTransaction.requiringNew()
            .call(() -> connectionRepository.findConvertibleGarminIds(limit, skip));
    int converted = 0;
    int refused = 0;
    int failed = 0;
    boolean rateLimited = false;
    boolean tripped = false;
    Map<Long, Integer> unprovenRefusals = new HashMap<>();
    for (Long id : ids) {
      Result result = convertOne(id);
      switch (result.outcome()) {
        case CONVERTED -> converted++;
        case REFUSED -> refused++;
        case REFUSED_UNPROVEN -> {
          retryNotBefore.put(id, now.plus(UNPROVEN_RETRY_AFTER));
          int count = unprovenRefusals.merge(result.domainId(), 1, Integer::sum);
          if (count >= BREAKER_THRESHOLD) {
            tripped = true;
            pausedUntil = now.plus(BREAKER_PAUSE);
            LOG.errorf(
                "Garmin OAuth 2.0 migration stopped: domain %d had %d refusals and no successful"
                    + " exchange. Wrong consumer secret, or the Garmin application not converted"
                    + " yet? Nothing was marked; paused for %s",
                result.domainId(), count, BREAKER_PAUSE);
          }
        }
        case FAILED -> {
          failed++;
          retryNotBefore.put(id, now.plus(RETRY_AFTER));
        }
        case RATE_LIMITED -> {
          rateLimited = true;
          pausedUntil = now.plus(RATE_LIMIT_PAUSE);
        }
        case SKIPPED -> retryNotBefore.put(id, now.plus(RETRY_AFTER));
      }
      if (rateLimited || tripped) {
        break;
      }
    }
    if (!ids.isEmpty()) {
      LOG.infof(
          "Garmin OAuth 2.0 migration: %d converted, %d refused, %d failed%s",
          converted,
          refused,
          failed,
          rateLimited ? ", paused by Garmin's rate limit" : tripped ? ", circuit breaker" : "");
    }
    return new Report(converted, refused, failed, rateLimited, tripped);
  }

  /** For the tests: a job that is neither paused nor holding any connection back. */
  void resetForTests() {
    retryNotBefore.clear();
    pausedUntil = Instant.EPOCH;
  }

  /**
   * One conversion, in the transaction of {@link GarminTokenMigration#convertNow} — none of this
   * job's own, so that nothing but the exchange can roll it back.
   */
  private Result convertOne(Long connectionId) {
    try {
      return Result.of(migration.convertNow(connectionId) ? Outcome.CONVERTED : Outcome.SKIPPED);
    } catch (RuntimeException e) {
      if (GpsTokenRefusedException.isCausedBy(e)) {
        return refused(connectionId);
      }
      if (GpsRateLimitedException.isCausedBy(e)) {
        return Result.of(Outcome.RATE_LIMITED);
      }
      LOG.warnf(
          "Garmin OAuth 2.0 migration of connection %d failed: %s", connectionId, e.toString());
      return Result.of(Outcome.FAILED);
    }
  }

  private Result refused(Long connectionId) {
    try {
      Long domainId =
          QuarkusTransaction.requiringNew()
              .call(() -> {
                var connection = connectionRepository.findById(connectionId);
                return connection == null ? null : connection.getUser().getDomain().getId();
              });
      if (domainId == null) {
        return Result.of(Outcome.SKIPPED);
      }
      if (!migration.isExchangeProven(domainId)) {
        LOG.infof(
            "Garmin OAuth 2.0 migration: connection %d refused, nothing marked (no exchange has"
                + " succeeded in domain %d yet)",
            connectionId, domainId);
        return new Result(Outcome.REFUSED_UNPROVEN, domainId);
      }
      QuarkusTransaction.requiringNew()
          .run(() -> connectionRepository.markSyncReconnectRequired(connectionId, Instant.now()));
      LOG.infof("Garmin OAuth 2.0 migration: token of connection %d refused", connectionId);
      return Result.of(Outcome.REFUSED);
    } catch (RuntimeException e) {
      LOG.warnf(
          "Garmin OAuth 2.0 migration of connection %d failed: %s", connectionId, e.toString());
      return Result.of(Outcome.FAILED);
    }
  }
}

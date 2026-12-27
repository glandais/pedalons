package fr.pedalons.service.route;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.infrastructure.lock.SessionAdvisoryLock;
import fr.pedalons.repository.route.ClimbsBackfillRepository;
import fr.pedalons.repository.route.ClimbsBackfillRepository.Stored;
import io.agroal.api.AgroalDataSource;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.sql.SQLException;
import java.util.List;
import java.util.function.BooleanSupplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Detects again the climbs of the tracks saved under an earlier detector (docs/LEDGER_*.md
 * API-352; {@link GpxTrack#CLIMBS_VERSION}): every five minutes, takes a batch of tracks, most
 * recent route first, and reads the climbs on the <b>stored</b> points ({@link
 * GpxPipeline#climbsOf}). No call, no file read or rewritten, nothing pushed to the GPS services:
 * neither the GPX nor the FIT carries the climbs.
 *
 * <p>Per track, the detection runs outside any transaction, and the write gives way to a save made
 * meanwhile. A track that cannot be read again keeps its climbs and is marked, so that the loop
 * ends. A pass holds a session advisory lock without waiting, so the two backends of a rolling
 * deploy never run it at once.
 */
@ApplicationScoped
public class ClimbsBackfill {

  private static final Logger LOG = Logger.getLogger(ClimbsBackfill.class);

  @ConfigProperty(name = "pedalons.climbs.backfill.enabled", defaultValue = "true")
  boolean enabled;

  /** Tracks read by one pass. */
  @ConfigProperty(name = "pedalons.climbs.backfill.batch", defaultValue = "200")
  int batch;

  @Inject AgroalDataSource dataSource;
  @Inject ClimbsBackfillRepository repository;
  @Inject GpxPipeline pipeline;

  private volatile boolean foundLastTime;

  /** What one pass did: tracks read again, and those among them whose climbs changed. */
  public record Report(int read, int changed) {}

  /** For the tests: the switch and the batch. */
  public void setForTest(boolean enabled, int batch) {
    this.enabled = enabled;
    this.batch = batch;
    this.foundLastTime = false;
  }

  @Scheduled(every = "5m", delayed = "4m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void run() {
    try {
      runOnce();
    } catch (Exception e) {
      LOG.error("Climbs catch-up failed", e);
    }
  }

  /**
   * One pass, under the lock. Public for the tests.
   *
   * @return what it did; nothing when off or when another backend holds the lock
   */
  public Report runOnce() {
    if (!enabled || batch <= 0) {
      return new Report(0, 0);
    }
    SessionAdvisoryLock lock;
    try {
      lock = SessionAdvisoryLock.tryAcquire(dataSource, "climbs-backfill", "Climbs catch-up");
    } catch (SQLException e) {
      throw new IllegalStateException("Climbs catch-up: lock failed", e);
    }
    if (lock == null) {
      LOG.debug("Climbs catch-up: another backend runs it");
      return new Report(0, 0);
    }
    try (lock) {
      return pass(lock::held);
    }
  }

  /** {@code held} false once the advisory lock is lost: the pass stops before its next track. */
  private Report pass(BooleanSupplier held) {
    List<Long> candidates =
        QuarkusTransaction.requiringNew().call(() -> repository.findCandidates(batch));
    int read = 0;
    int changed = 0;
    for (long trackId : candidates) {
      if (!held.getAsBoolean()) {
        break;
      }
      Stored stored = QuarkusTransaction.requiringNew().call(() -> repository.find(trackId));
      if (stored == null) {
        // Replaced since the candidates were read
        continue;
      }
      List<ClimbData> climbs = detect(trackId, stored);
      boolean same = climbs.equals(stored.climbs());
      boolean written =
          QuarkusTransaction.requiringNew()
              .call(() -> same ? repository.confirm(trackId) : repository.replace(trackId, climbs));
      if (written) {
        read++;
        if (!same) {
          changed++;
        }
      }
    }
    boolean found = !candidates.isEmpty();
    if (found) {
      LOG.infof("Climbs catch-up: %d track(s) read again, %d with other climbs", read, changed);
    } else if (foundLastTime) {
      LOG.info("Climbs catch-up done: no track left behind the current detector");
    }
    foundLastTime = found;
    return new Report(read, changed);
  }

  /** The climbs the current detector finds, the stored ones when the points break it. */
  private List<ClimbData> detect(long trackId, Stored stored) {
    try {
      return pipeline.climbsOf(stored.points());
    } catch (RuntimeException e) {
      LOG.errorf(e, "Climbs catch-up: track %s unusable, climbs kept", TsidUtils.toString(trackId));
      return stored.climbs();
    }
  }
}

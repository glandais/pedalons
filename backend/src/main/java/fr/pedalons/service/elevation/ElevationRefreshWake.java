package fr.pedalons.service.elevation;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Status;
import jakarta.transaction.Synchronization;
import jakarta.transaction.TransactionSynchronizationRegistry;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Wakes {@link ElevationRefreshWorker} right after the transaction that queued an immediate
 * request commits, instead of waiting for its 30 s tick (docs/LEDGER_*.md API-236). The drain runs
 * on a virtual thread; {@link ElevationRefreshWorker#drain()} is single-instance per JVM, so a
 * wake-up never doubles the load on IGN.
 *
 * <p>Switch: {@code pedalons.elevation.async-hd.wake.enabled}; off, the tick alone picks the
 * request up (it is already due). Off in the tests, where nothing runs by itself.
 */
@ApplicationScoped
public class ElevationRefreshWake {

  private static final Logger LOG = Logger.getLogger(ElevationRefreshWake.class);

  @ConfigProperty(name = "pedalons.elevation.async-hd.wake.enabled", defaultValue = "true")
  boolean enabled;

  @Inject TransactionSynchronizationRegistry txRegistry;
  @Inject ElevationRefreshWorker worker;

  /**
   * Drains the queue once the current transaction has committed; at once when none is active;
   * never when it is marked for rollback or ends in one.
   */
  public void wakeAfterCommit() {
    if (!enabled) {
      return;
    }
    int status = txRegistry.getTransactionStatus();
    if (status == Status.STATUS_NO_TRANSACTION) {
      wake();
      return;
    }
    if (status != Status.STATUS_ACTIVE) {
      return;
    }
    txRegistry.registerInterposedSynchronization(
        new Synchronization() {
          @Override
          public void beforeCompletion() {
            // the outcome is not known yet
          }

          @Override
          public void afterCompletion(int outcome) {
            if (outcome == Status.STATUS_COMMITTED) {
              wake();
            }
          }
        });
  }

  private void wake() {
    Thread.ofVirtual().name("elevation-refresh-wake").start(this::drainQuietly);
  }

  private void drainQuietly() {
    try {
      worker.drain();
    } catch (RuntimeException e) {
      LOG.warn("Elevation refresh wake-up failed", e);
    }
  }
}

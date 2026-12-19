package fr.pedalons.service.thumbnail;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Status;
import jakarta.transaction.Synchronization;
import jakarta.transaction.TransactionSynchronizationRegistry;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * Wakes {@link ThumbnailRequestWorker} right after the transaction that asked for a drawing commits
 * (docs/LEDGER_*.md OPS-78), as {@code ElevationRefreshWake} does: the save has answered by then.
 * One wake-up per transaction, however many requests it made (a series of rides). The drain runs on
 * a virtual thread and is single-instance per JVM.
 *
 * <p>Switch: {@code pedalons.thumbnails.requests.wake.enabled}; off, the worker's tick alone picks
 * the requests up. Off in the tests, which draw by calling {@link
 * ThumbnailRequestWorker#processDue}.
 */
@ApplicationScoped
public class ThumbnailRequestWake {

  private static final Logger LOG = Logger.getLogger(ThumbnailRequestWake.class);

  private static final String REGISTERED = "pedalons.thumbnails.requests.wake";

  @ConfigProperty(name = "pedalons.thumbnails.requests.wake.enabled", defaultValue = "true")
  boolean enabled;

  @Inject TransactionSynchronizationRegistry txRegistry;
  @Inject ThumbnailRequestWorker worker;

  /** For the tests: the one that proves the save answers before the drawing. */
  public void setEnabledForTest(boolean enabled) {
    this.enabled = enabled;
  }

  /**
   * Drains the requests once the current transaction has committed; at once when none is active;
   * never when it ends in a rollback.
   */
  public void afterCommit() {
    if (!enabled) {
      return;
    }
    int status = txRegistry.getTransactionStatus();
    if (status == Status.STATUS_NO_TRANSACTION) {
      wake();
      return;
    }
    if (status != Status.STATUS_ACTIVE || txRegistry.getResource(REGISTERED) != null) {
      return;
    }
    txRegistry.putResource(REGISTERED, Boolean.TRUE);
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
    Thread.ofVirtual().name("thumbnail-request-wake").start(this::drainQuietly);
  }

  private void drainQuietly() {
    try {
      worker.drain();
    } catch (RuntimeException e) {
      LOG.warn("Thumbnail request wake-up failed", e);
    }
  }
}

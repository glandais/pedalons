package fr.pedalons.service.elevation;

import fr.pedalons.repository.route.ElevationRefreshRepository.Claim;
import fr.pedalons.repository.route.ElevationRefreshRepository.PreviewClaim;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.context.control.ActivateRequestContext;
import jakarta.inject.Inject;
import java.time.Duration;
import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicBoolean;
import org.jboss.logging.Logger;

/**
 * Recomputes with the HD elevation source the tracks (routes, then GPX-tool previews) saved with the fast one, once they have been
 * left alone for a while (docs/LEDGER_*.md API-131, plan {@code
 * docs/plans/archive/2026-10-17-altitude-hd-asynchrone.md} §4.4).
 *
 * <p>Every 30 seconds, one request at a time (IGN's 20 requests per second are shared with
 * whatever the other backend of a rolling deploy does), until none is due or the tick's {@link
 * #TIME_BUDGET} is spent. Each request is claimed in a transaction of its own ({@code FOR UPDATE
 * SKIP LOCKED} and a lease, so two backends never take the same one), computed with no transaction
 * open, then written in a short one that checks the track did not change meanwhile — see {@link
 * ElevationRefreshService}.
 *
 * <p>Keeps draining the queue when {@code pedalons.elevation.async-hd.enabled} is off: that switch
 * only stops new requests, and the routes already saved fast would otherwise stay so.
 *
 * <p>The requests marked {@code backfill}, queued by {@link NetworkEdgesBackfill} (ledger API-198)
 * or left by the former catch-up of the fleet (ledger API-150), are served after the normal ones.
 *
 * <p>No {@code @Transactional}, as in {@code GpsRouteSyncWorker}. The worker runs without a request
 * domain; everything it reads or writes is keyed by the route id taken from the queue.
 */
@ApplicationScoped
public class ElevationRefreshWorker {

  private static final Logger LOG = Logger.getLogger(ElevationRefreshWorker.class);

  /** No new request is started once a tick has run this long. */
  static final Duration TIME_BUDGET = Duration.ofSeconds(60);

  @Inject ElevationRefreshService service;

  @Scheduled(every = "30s", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    drain();
  }

  /** One drain at a time in this JVM, shared by the tick and the wake-ups. */
  private final AtomicBoolean running = new AtomicBoolean();

  /** A drain was asked for while another one ran: the running one goes round again. */
  private final AtomicBoolean pending = new AtomicBoolean();

  /**
   * Drains the due requests, alone in this JVM: the tick and {@link ElevationRefreshWake} both come
   * here, and IGN's rate is shared, so two drains never run at once. A call made while one runs
   * only flags {@code pending}; the running one then goes round once more, so a request queued
   * right after its last empty pass is not left to the next tick (docs/LEDGER_*.md API-236).
   * Activates a request context: the wake-up thread has none.
   */
  @ActivateRequestContext
  public void drain() {
    pending.set(true);
    while (pending.get() && running.compareAndSet(false, true)) {
      try {
        pending.set(false);
        int processed = processDue();
        if (processed > 0) {
          LOG.debugf("Elevation refresh worker: %d request(s) processed", processed);
        }
      } catch (Exception e) {
        LOG.error("Elevation refresh failed", e);
      } finally {
        running.set(false);
      }
    }
  }

  /** Processes the next due route request, else preview request, of a kind; false when none. */
  private boolean processNext(boolean backfill) {
    Optional<Claim> claim = service.claimNext(Instant.now(), backfill);
    if (claim.isPresent()) {
      service.process(claim.get());
      return true;
    }
    Optional<PreviewClaim> previewClaim = service.claimNextPreview(Instant.now(), backfill);
    if (previewClaim.isEmpty()) {
      return false;
    }
    service.processPreview(previewClaim.get());
    return true;
  }

  /**
   * Processes due requests until none is left or the tick's budget is spent. Public for the tests
   * (scheduler off, elevation provider faked).
   *
   * @return how many requests were processed
   */
  public int processDue() {
    Instant started = Instant.now();
    int processed = 0;
    while (Duration.between(started, Instant.now()).compareTo(TIME_BUDGET) <= 0) {
      // Strict priority: normal requests (routes, then previews), then the fleet's catch-up
      if (processNext(false) || processNext(true)) {
        processed++;
        continue;
      }
      break;
    }
    return processed;
  }
}

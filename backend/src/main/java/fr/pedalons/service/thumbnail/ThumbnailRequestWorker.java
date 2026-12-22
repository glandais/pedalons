package fr.pedalons.service.thumbnail;

import fr.pedalons.domain.common.TeamEntity;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository;
import fr.pedalons.repository.thumbnail.ThumbnailBackfillRepository.Requested;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.context.control.ActivateRequestContext;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.locks.ReentrantLock;
import java.util.function.Supplier;
import org.jboss.logging.Logger;

/**
 * Draws the thumbnails of the routes, rides and trips whose save asked for it (docs/LEDGER_*.md OPS-78),
 * after the save has answered: {@code team_entities.thumbnail_requested_at} is the request, written
 * by the save in its own transaction.
 *
 * <p>One drawing at a time per backend, the most recent request first (what people are looking at
 * before the stock of a migration). Woken after the commit by {@link ThumbnailRequestWake}, with a
 * pass every minute as the net: a backend stopped between the answer and the drawing leaves the
 * request in the database, which a pass of any backend takes up once its lease is over.
 *
 * <p>A request is taken in a short transaction ({@code for update skip locked}) that puts a lease
 * on it ({@code thumbnail_retry_at}), then drawn in another: only the thumbnail rows are locked
 * meanwhile, never the entity's nor a route's GPX and FIT, so neither the next save (the sheet
 * saves every 2 s) nor the HD catch-up of a route waits for the renders. The drawing changes
 * neither the version nor the {@code updated_at} of the entity. A
 * request replaced by a newer save during the drawing is not cleared: the drawing is rolled back
 * (its files deleted) and the newer one is drawn next.
 *
 * <p>A failed render (static-map down, upload) leaves the entity without the thumbnail, as the
 * inline drawing did, counts an attempt and delays the next one like {@link ThumbnailBackfill}
 * (15 minutes, doubled each time); the pass ends there. Five attempts give up until the next save.
 */
@ApplicationScoped
public class ThumbnailRequestWorker {

  private static final Logger LOG = Logger.getLogger(ThumbnailRequestWorker.class);

  /** The lease on a request being drawn; also what a drawing may last. */
  static final Duration LEASE = Duration.ofMinutes(5);

  @Inject ThumbnailBackfillRepository repository;
  @Inject ThumbnailService thumbnailService;
  @Inject EntityManager entityManager;

  /** One drawing at a time in this JVM, shared by the tick and the wake-ups. */
  private final ReentrantLock lock = new ReentrantLock(true);

  /** A drain was asked for while another one ran: the running one goes round again. */
  private final AtomicBoolean pending = new AtomicBoolean();

  /** Thrown to roll the drawing back: a newer request replaced the one it answered. */
  private static final class StaleRequest extends RuntimeException {
    StaleRequest() {
      super("stale thumbnail request", null, false, false);
    }
  }

  private enum Step {
    NONE,
    DRAWN,
    STALE,
    FAILED
  }

  @Scheduled(every = "1m", delayed = "1m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void tick() {
    drain();
  }

  /**
   * Draws the requests, alone in this JVM. A call made while one runs only flags {@code pending};
   * the running one goes round once more, so a request made right after its last empty pass is not
   * left to the tick. Activates a request context: the wake-up thread has none.
   */
  @ActivateRequestContext
  public void drain() {
    pending.set(true);
    while (pending.get() && lock.tryLock()) {
      try {
        pending.set(false);
        int drawn = processDue(Instant::now);
        if (drawn > 0) {
          LOG.debugf("Thumbnail requests: %d drawn", drawn);
        }
      } catch (Exception e) {
        LOG.error("Thumbnail request drawing failed", e);
      } finally {
        lock.unlock();
      }
    }
  }

  /** For the tests: returns once the drawing running in this JVM, if any, is over. */
  public void drainForTest() {
    lock.lock();
    lock.unlock();
  }

  /**
   * Draws the due requests until none is left, stopping at the first failure (static-map may be
   * down, it is not hammered). Public for the tests (scheduler and wake-up off).
   *
   * @return how many were drawn
   */
  public int processDue(Instant now) {
    return processDue(() -> now);
  }

  /** The clock is read at each request: a long queue must not hand out leases already over. */
  private int processDue(Supplier<Instant> clock) {
    int drawn = 0;
    while (true) {
      Step step = step(clock.get());
      if (step == Step.NONE || step == Step.FAILED) {
        return drawn;
      }
      if (step == Step.DRAWN) {
        drawn++;
      }
    }
  }

  private Step step(Instant now) {
    Requested requested =
        QuarkusTransaction.requiringNew()
            .call(() -> repository.claimRequested(now, ThumbnailBackfill.MAX_ATTEMPTS, LEASE));
    if (requested == null) {
      return Step.NONE;
    }
    long id = requested.id();
    try {
      return QuarkusTransaction.requiringNew()
          .timeout((int) LEASE.toSeconds())
          .call(() -> draw(requested, now));
    } catch (StaleRequest e) {
      // Rolled back with its files: the newer request is taken next
      return Step.STALE;
    } catch (RuntimeException e) {
      LOG.warnf(e, "Thumbnail request: drawing %s failed", id);
      // The drawing is rolled back: count the failure apart
      QuarkusTransaction.requiringNew()
          .run(() -> repository.recordRequestFailure(id, requested.seen(), now));
      return Step.FAILED;
    }
  }

  private Step draw(Requested requested, Instant now) {
    long id = requested.id();
    // Only the thumbnail rows, never the entity's own: a save does not wait for the renders
    repository.lockAssets(id);
    TeamEntity entity = entityManager.find(TeamEntity.class, id);
    if (entity == null) {
      repository.clearRequest(id, requested.seen());
      return Step.DRAWN;
    }
    if (thumbnailService.drawRequested(entity)) {
      if (!repository.clearRequest(id, requested.seen())) {
        // A newer save asked again meanwhile: this drawing is of the former routes. Rolled back,
        // which deletes its new files; the loop takes the newer request next.
        throw new StaleRequest();
      }
      thumbnailService.announce(entity);
      return Step.DRAWN;
    }
    // The failed thumbnail was removed by the drawing: the clients must let go of the old one
    repository.recordRequestFailure(id, requested.seen(), now);
    thumbnailService.announce(entity);
    return Step.FAILED;
  }
}

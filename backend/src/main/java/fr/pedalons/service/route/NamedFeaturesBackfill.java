package fr.pedalons.service.route;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.infrastructure.lock.SessionAdvisoryLock;
import fr.pedalons.infrastructure.routedetails.RouteDetailsException;
import fr.pedalons.repository.route.NamedFeaturesBackfillRepository;
import fr.pedalons.repository.route.NamedFeaturesBackfillRepository.Candidate;
import io.agroal.api.AgroalDataSource;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.sql.SQLException;
import java.time.Instant;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;

/**
 * The catch-up of the named passes, saddles and peaks of the tracks saved before they were asked
 * for (docs/LEDGER_*.md API-281), and again after a bump of {@link NamedFeaturesDocument#VERSION}:
 * every five minutes, takes a batch of tracks without a current document (routes that are not
 * PENDING, most recent first), asks osm-route-details for the named features along the <b>stored</b> points
 * ({@link GpxPipeline#namedFeaturesOf}) and writes the document. One {@code fast} call per track
 * (a track over about 188 km counts for several slices): Mapterhorn only, no IGN budget, no
 * {@code full} queue, no file rewritten, nothing pushed to the GPS services.
 *
 * <p>Off by default ({@code pedalons.named-features.backfill.enabled}): the operator starts it once
 * the release is out, and watches the memory of the engine. The pace is {@code per-hour}, spread
 * over passes every five minutes. A route that is {@code PENDING} is left to its HD catch-up,
 * which writes the document of the full answer; a {@code FAST} one (the catch-up gave up) is
 * filled here.
 *
 * <p>Per track, three phases: the points in a short transaction, the call outside any, the write in
 * a short transaction that writes only while the track still has no current document (a save made
 * meanwhile wins; a stale entity flush that nulls it again just makes the next pass redo it). A
 * transient failure (the service down or overloaded) or an answer with no list (the table not
 * loaded: the service no longer announces them) ends the pass and writes nothing: the next one
 * starts again from the same track. A failure that would come back (a refused request, an
 * unreadable answer, no data, no list while the service still announces named features) writes
 * {@link NamedFeaturesDocument#error} so that the loop ends; it is tried again only by a new save
 * or a version bump.
 *
 * <p>A pass holds a session advisory lock without waiting, so the two backends of a rolling deploy
 * never run it at once.
 */
@ApplicationScoped
public class NamedFeaturesBackfill {

  private static final Logger LOG = Logger.getLogger(NamedFeaturesBackfill.class);

  /** Passes per hour: the batch is the hourly pace over this. */
  static final int PASSES_PER_HOUR = 12;

  @ConfigProperty(name = "pedalons.named-features.backfill.enabled", defaultValue = "false")
  boolean enabled;

  /** Tracks asked per hour. */
  @ConfigProperty(name = "pedalons.named-features.backfill.per-hour", defaultValue = "120")
  int perHour;

  @Inject AgroalDataSource dataSource;
  @Inject NamedFeaturesBackfillRepository repository;
  @Inject GpxPipeline pipeline;

  private volatile boolean foundLastTime;
  private final AtomicBoolean unavailableLogged = new AtomicBoolean();

  /** What one pass did: documents written, and tracks marked {@code error}. */
  public record Report(int written, int failed) {}

  /** For the tests: the switch and the hourly pace. */
  public void setForTest(boolean enabled, int perHour) {
    this.enabled = enabled;
    this.perHour = perHour;
    this.foundLastTime = false;
    this.unavailableLogged.set(false);
  }

  @Scheduled(every = "5m", delayed = "3m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void run() {
    try {
      runOnce(Instant.now());
    } catch (Exception e) {
      LOG.error("Named features catch-up failed", e);
    }
  }

  /** Tracks per pass: the hourly pace over {@link #PASSES_PER_HOUR}, at least one. */
  int batch() {
    return Math.max(1, (int) Math.ceil(perHour / (double) PASSES_PER_HOUR));
  }

  /**
   * One pass, under the lock. Public for the tests.
   *
   * @return what it did; nothing when off, when the service serves none, or when another backend
   *     holds the lock
   */
  public Report runOnce(Instant now) {
    if (!enabled || perHour <= 0) {
      return new Report(0, 0);
    }
    if (!pipeline.namedFeaturesAvailable()) {
      if (unavailableLogged.compareAndSet(false, true)) {
        LOG.warn("Named features catch-up: osm-route-details serves none (or the switch is off)");
      }
      return new Report(0, 0);
    }
    unavailableLogged.set(false);
    SessionAdvisoryLock lock;
    try {
      lock =
          SessionAdvisoryLock.tryAcquire(
              dataSource, "named-features-backfill", "Named features catch-up");
    } catch (SQLException e) {
      throw new IllegalStateException("Named features catch-up: lock failed", e);
    }
    if (lock == null) {
      LOG.debug("Named features catch-up: another backend runs it");
      return new Report(0, 0);
    }
    try (lock) {
      return pass(now, lock::held);
    }
  }

  /** {@code held} false once the advisory lock is lost: the pass stops before its next track. */
  private Report pass(Instant now, BooleanSupplier held) {
    List<Candidate> candidates =
        QuarkusTransaction.requiringNew().call(() -> repository.findCandidates(batch()));
    int written = 0;
    int failed = 0;
    for (Candidate candidate : candidates) {
      if (!held.getAsBoolean()) {
        break;
      }
      NamedFeaturesDocument document = documentOf(candidate, now);
      if (document == null) {
        // The service is down or serves none for now: the next pass starts again from here
        break;
      }
      boolean stored =
          QuarkusTransaction.requiringNew()
              .call(() -> repository.write(candidate.trackId(), document));
      if (stored) {
        written++;
        if (NamedFeaturesDocument.STATUS_ERROR.equals(document.status())) {
          failed++;
        }
      }
    }
    boolean found = !candidates.isEmpty();
    if (found) {
      int remaining = QuarkusTransaction.requiringNew().call(repository::remaining);
      LOG.infof(
          "Named features catch-up: %d track(s) written (%d marked as error), %d left",
          written, failed, remaining);
    } else if (foundLastTime) {
      LOG.info("Named features catch-up done: no track left without its named features");
    }
    foundLastTime = found;
    return new Report(written, failed);
  }

  /**
   * The document to write for {@code candidate}: the answer's, {@link
   * NamedFeaturesDocument#tooShort}, or {@link NamedFeaturesDocument#error} when the failure would
   * come back; null when the next pass should try again (a transient failure, or the service no
   * longer serves named features).
   */
  private NamedFeaturesDocument documentOf(Candidate candidate, Instant now) {
    String track = TsidUtils.toString(candidate.trackId());
    // A failure of the database is not the track's: it ends the pass, nothing is marked
    List<GpxTrack.TrackPoint> points =
        QuarkusTransaction.requiringNew().call(() -> repository.points(candidate.trackId()));
    List<ClimbData> climbs =
        QuarkusTransaction.requiringNew().call(() -> repository.climbs(candidate.trackId()));
    try {
      NamedFeaturesDocument document = pipeline.namedFeaturesOf(points, climbs, candidate.name());
      if (document != null) {
        return document;
      }
      // No list. If the service stopped serving them (table unloaded, image rolled back), the next
      // pass tries again; if it still does, the list is missing for this track (a stitching
      // failure on a sliced track, say), which would come back and stall the loop at it
      if (!pipeline.namedFeaturesAvailable()) {
        LOG.warnf("Named features catch-up: no list for track %s, pass ended", track);
        return null;
      }
      LOG.errorf("Named features catch-up: no list for track %s though served, given up", track);
      return NamedFeaturesDocument.error(now);
    } catch (RouteDetailsException e) {
      if (e.kind() == RouteDetailsException.Kind.TRANSIENT) {
        LOG.warnf("Named features catch-up: service failed for track %s, pass ended: %s", track, e);
        return null;
      }
      // A 400 may be an engine rolled back below api 1.18 whose capabilities were cached: the
      // gateway has dropped them, so this reads them afresh. Not the track's fault: nothing marked
      if (e.kind() == RouteDetailsException.Kind.BUG && !pipeline.namedFeaturesAvailable()) {
        LOG.warnf(
            "Named features catch-up: track %s refused and the service no longer serves named"
                + " features, pass ended: %s",
            track, e);
        return null;
      }
      LOG.errorf(e, "Named features catch-up: track %s given up (%s)", track, e.kind());
      return NamedFeaturesDocument.error(now);
    } catch (RuntimeException e) {
      LOG.errorf(e, "Named features catch-up: track %s unusable, given up", track);
      return NamedFeaturesDocument.error(now);
    }
  }
}

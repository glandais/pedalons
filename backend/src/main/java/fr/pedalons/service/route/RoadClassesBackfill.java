package fr.pedalons.service.route;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.TrackSurfaceDocument;
import fr.pedalons.infrastructure.lock.SessionAdvisoryLock;
import fr.pedalons.infrastructure.routedetails.RouteDetailsException;
import fr.pedalons.repository.route.RoadClassesBackfillRepository;
import fr.pedalons.repository.route.RoadClassesBackfillRepository.Stored;
import fr.pedalons.service.surface.RoadClasses;
import fr.pedalons.service.surface.RouteSurfaceAnswer;
import io.agroal.api.AgroalDataSource;
import io.quarkus.narayana.jta.QuarkusTransaction;
import io.quarkus.scheduler.Scheduled;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.sql.SQLException;
import java.util.List;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.function.BooleanSupplier;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * Adds the classes of the roads to the surface of the tracks saved before osm-route-details gave
 * them (docs/LEDGER_*.md API-337), which the traffic to expect on asphalt is deduced from: every
 * five minutes, takes a batch of tracks whose document says nobody asked, most recent route first,
 * asks the typology along the <b>stored</b> points ({@link GpxPipeline#typologyOf}) and writes the
 * classes into the document ({@link RoadClasses}), the surfaces staying as they are. One {@code
 * fast} call per track (a track over about 188 km counts for several slices): no IGN budget, no
 * file rewritten, nothing pushed to the GPS services.
 *
 * <p>Built like {@link NamedFeaturesBackfill}, whose rules it follows: off by default ({@code
 * pedalons.road-classes.backfill.enabled}), three phases per track with the call outside any
 * transaction, a write that gives way to a save made meanwhile, a transient failure that ends the
 * pass and writes nothing, a failure that would come back marked {@link
 * TrackSurfaceDocument#ROAD_CLASSES_ERROR} so that the loop ends, and a session advisory lock so
 * that the two backends of a rolling deploy never run it at once.
 */
@ApplicationScoped
public class RoadClassesBackfill {

  private static final Logger LOG = Logger.getLogger(RoadClassesBackfill.class);

  /** Passes per hour: the batch is the hourly pace over this. */
  static final int PASSES_PER_HOUR = 12;

  @ConfigProperty(name = "pedalons.road-classes.backfill.enabled", defaultValue = "false")
  boolean enabled;

  /** Tracks asked per hour. */
  @ConfigProperty(name = "pedalons.road-classes.backfill.per-hour", defaultValue = "120")
  int perHour;

  @Inject AgroalDataSource dataSource;
  @Inject RoadClassesBackfillRepository repository;
  @Inject GpxPipeline pipeline;

  private volatile boolean foundLastTime;
  private final AtomicBoolean unavailableLogged = new AtomicBoolean();

  /** What one pass did: documents written, and tracks marked {@code error} among them. */
  public record Report(int written, int failed) {}

  /** For the tests: the switch and the hourly pace. */
  public void setForTest(boolean enabled, int perHour) {
    this.enabled = enabled;
    this.perHour = perHour;
    this.foundLastTime = false;
    this.unavailableLogged.set(false);
  }

  @Scheduled(every = "5m", delayed = "4m", concurrentExecution = Scheduled.ConcurrentExecution.SKIP)
  void run() {
    try {
      runOnce();
    } catch (Exception e) {
      LOG.error("Road classes catch-up failed", e);
    }
  }

  /** Tracks per pass: the hourly pace over {@link #PASSES_PER_HOUR}, at least one. */
  int batch() {
    return Math.max(1, (int) Math.ceil(perHour / (double) PASSES_PER_HOUR));
  }

  /**
   * One pass, under the lock. Public for the tests.
   *
   * @return what it did; nothing when off, when the service gives no road class, or when another
   *     backend holds the lock
   */
  public Report runOnce() {
    if (!enabled || perHour <= 0) {
      return new Report(0, 0);
    }
    if (!pipeline.roadClassesAvailable()) {
      if (unavailableLogged.compareAndSet(false, true)) {
        LOG.warn("Road classes catch-up: osm-route-details gives none (api before 1.20)");
      }
      return new Report(0, 0);
    }
    unavailableLogged.set(false);
    SessionAdvisoryLock lock;
    try {
      lock =
          SessionAdvisoryLock.tryAcquire(
              dataSource, "road-classes-backfill", "Road classes catch-up");
    } catch (SQLException e) {
      throw new IllegalStateException("Road classes catch-up: lock failed", e);
    }
    if (lock == null) {
      LOG.debug("Road classes catch-up: another backend runs it");
      return new Report(0, 0);
    }
    try (lock) {
      return pass(lock::held);
    }
  }

  /** {@code held} false once the advisory lock is lost: the pass stops before its next track. */
  private Report pass(BooleanSupplier held) {
    List<Long> candidates =
        QuarkusTransaction.requiringNew().call(() -> repository.findCandidates(batch()));
    int written = 0;
    int failed = 0;
    for (long trackId : candidates) {
      if (!held.getAsBoolean()) {
        break;
      }
      Stored stored = QuarkusTransaction.requiringNew().call(() -> repository.find(trackId));
      if (stored == null) {
        // Replaced since the candidates were read
        continue;
      }
      TrackSurfaceDocument filled = fill(trackId, stored);
      if (filled == null) {
        // The service is down or gives no class for now: the next pass starts again from here
        break;
      }
      if (QuarkusTransaction.requiringNew()
          .call(() -> repository.write(trackId, stored.surfaces(), filled))) {
        written++;
        if (TrackSurfaceDocument.ROAD_CLASSES_ERROR.equals(filled.roadClasses())) {
          failed++;
        }
      }
    }
    boolean found = !candidates.isEmpty();
    if (found) {
      int remaining = QuarkusTransaction.requiringNew().call(repository::remaining);
      LOG.infof(
          "Road classes catch-up: %d track(s) written (%d marked as error), %d left",
          written, failed, remaining);
    } else if (foundLastTime) {
      LOG.info("Road classes catch-up done: no track left without its road classes");
    }
    foundLastTime = found;
    return new Report(written, failed);
  }

  /** The document to write; null when the next pass should try this track again. */
  private @Nullable TrackSurfaceDocument fill(long trackId, Stored stored) {
    String track = TsidUtils.toString(trackId);
    try {
      RouteSurfaceAnswer answer = pipeline.typologyOf(stored.points());
      if (answer != null) {
        return RoadClasses.fill(stored.surfaces(), answer);
      }
      LOG.errorf("Road classes catch-up: no segments for track %s, given up", track);
    } catch (RouteDetailsException e) {
      // A 400 may come from an engine rolled back whose capabilities were cached: the gateway has
      // dropped them, so this reads them afresh. Not the track's fault: nothing marked
      if (e.kind() == RouteDetailsException.Kind.TRANSIENT || !pipeline.roadClassesAvailable()) {
        LOG.warnf("Road classes catch-up: service failed for track %s, pass ended: %s", track, e);
        return null;
      }
      LOG.errorf(e, "Road classes catch-up: track %s given up (%s)", track, e.kind());
    } catch (RuntimeException e) {
      LOG.errorf(e, "Road classes catch-up: track %s unusable, given up", track);
    }
    return stored
        .surfaces()
        .withRoadClasses(stored.surfaces().ways(), TrackSurfaceDocument.ROAD_CLASSES_ERROR);
  }
}

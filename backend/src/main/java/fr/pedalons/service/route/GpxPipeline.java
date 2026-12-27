package fr.pedalons.service.route;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.GpxTrack;
import fr.pedalons.domain.route.NamedFeaturesDocument;
import fr.pedalons.enums.ElevationQuality;
import fr.pedalons.infrastructure.routedetails.RouteDetailsException;
import fr.pedalons.infrastructure.routedetails.RouteDetailsGateway;
import fr.pedalons.infrastructure.routedetails.RouteDetailsOptions;
import fr.pedalons.infrastructure.routedetails.RouteDetailsProfile;
import fr.pedalons.infrastructure.routedetails.RouteDetailsResponse;
import fr.pedalons.infrastructure.routedetails.RouteDetailsSection;
import fr.pedalons.service.route.edges.NetworkEdgesAnswer;
import fr.pedalons.service.surface.RouteSurfaceAnswer;
import io.github.glandais.elevation.CoordinatesElevation;
import io.github.glandais.elevation.LatLonElevation;
import io.github.glandais.engine.climb.ClimbDetectorJvm;
import io.github.glandais.engine.path.ElevationGainJvm;
import io.github.glandais.engine.path.ElevationStepJvm;
import io.github.glandais.engine.path.Path;
import io.github.glandais.engine.path.PathJvm;
import io.github.glandais.engine.path.PathSimplifier;
import io.github.glandais.engine.path.PathSimplifierJvm;
import io.github.glandais.engine.path.PointPerDistance;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jboss.logging.Logger;
import org.jspecify.annotations.Nullable;

/**
 * The geometry pipeline, shared by every producer of a track: read the elevations (bridge decks and
 * tunnels corrected, smoothed) and the ascent from osm-route-details, simplify, detect the climbs.
 * One place so route import, GPX previews and the planner cannot drift apart (docs/LEDGER_*.md
 * API-150).
 *
 * <p>Deliberately free of {@code java.nio.file}: {@link Path} here is vcyclist's immutable point
 * array, and the collision with {@code java.nio.file.Path} is contained by never importing both in
 * the same file. Each step returns a <b>new</b> {@link Path}; nothing is mutated, which is what
 * lets a caller keep the raw geometry and the processed one side by side.
 *
 * <ul>
 *   <li><b>Densify</b> the source to a point every {@value #SENT_MAX_GAP_M} m at most ({@link
 *       RouteDetailsTrack#densify}): the service answers the input points plus its breakpoints
 *       only, so a sparse input (a planner straight line) would get a profile sampled at a few
 *       breakpoints. 50 m is a third of the 150 m smoothing window; no source point is dropped.
 *   <li><b>One service call</b> through {@link RouteDetailsGateway} (thinned, sliced and stitched
 *       there), profile {@code fast} for {@link ElevationQuality#FAST} (Mapterhorn only) and {@code
 *       full} for {@link ElevationQuality#HD} (IGN LiDAR HD, decks in the surface model), sections
 *       {@code elevation} and {@code summary} — plus {@code typology} when the caller wants the
 *       surface of the same {@code full} call ({@link #processReported(Path, String,
 *       ElevationQuality, boolean)}) — {@code input_with_breakpoints} sampling, {@code smoothing_m =
 *       150}. The 150 m smoothing is <b>not optional</b>: gpx2web smoothed over that
 *       window, and every route since was measured that way — it is now the service's {@code
 *       ele_smoothed}.
 *   <li><b>The ascent</b> is the service's ({@code dem} preset), read from its cumulatives and set
 *       on the dense path, which Douglas-Peucker carries over unchanged: measured after the
 *       simplification, the ramps of a bridge on a flat route vanish (0.49 of the true D+ on
 *       vcyclist's Nantes bench).
 *   <li>{@code simplify(p, 3.0, 3.0)} — gpx2web's Douglas-Peucker tolerance, with the same ×3
 *       vertical exaggeration its ECEF projection applied — and the climb detection stay
 *       vcyclist's.
 * </ul>
 *
 * <p><b>Failure.</b> A call that fails, or an answer that cannot be used, never throws: the
 * original elevations are kept, resampled, smoothed and measured by vcyclist as before, and {@link
 * Processed#fallbackAfterErrorKm} is the whole length — {@code elevationFallback} for a FAST save,
 * a retry for the HD catch-up. {@code fast} is called with {@code accept_partial}: a typology
 * outage still gives Mapterhorn elevations, structures uncorrected, rather than a 503. {@code full}
 * is not: any outage is then a 503, retried later.
 *
 * <p>The call parks the calling thread, up to 15 s for {@code fast} and 100 s for {@code full} per
 * slice of about 188 km (the gateway's read timeouts). That is harmless here because the pipeline
 * runs under {@code @Transactional(NOT_SUPPORTED)}, so no DB connection is held while it blocks,
 * and it is why a caller with a user waiting asks for {@code FAST}: a {@code fast} call that gets no
 * answer also makes the gateway skip the next ones for a moment, so a caller looping over lines or
 * tracks waits for one timeout rather than one each. {@code full} runs in the HD worker, and in
 * the request only when {@code pedalons.elevation.async-hd.enabled} is off.
 */
@ApplicationScoped
public class GpxPipeline {

  /**
   * Bumped whenever the pipeline changes what it makes of a GPX (elevations, ascent, climbs), so
   * that what was built from a GPX by an earlier pipeline can be told apart and rebuilt. The
   * biketeam migration appends it to the fingerprint it records per route: a replay rebuilds every
   * route an earlier version built, once.
   *
   * <ul>
   *   <li>1 — gpx2web, then vcyclist 6.0 (Mapterhorn, raw ascent after simplification).
   *   <li>2 — vcyclist 6.8 (IGN LiDAR HD, bridge decks and tunnels, dead-band ascent before
   *       simplification; docs/LEDGER_*.md API-104, API-106).
   *   <li>3 — osm-route-details (api &ge; 1.6, profile {@code fast} for FAST, {@code full} for HD;
   *       its {@code meta.rules_version} is logged): terrain, bridges and tunnels, the 150 m
   *       smoothing and the dead-band ascent ({@code dem} preset) read from the service; vcyclist
   *       keeps Douglas-Peucker 3/3 and the climb detection (docs/LEDGER_*.md API-150).
   * </ul>
   *
   * <p>{@link ElevationQuality#FAST} and {@link ElevationQuality#HD} do <b>not</b> change this
   * number: a track first computed FAST is later recomputed HD, and that final result is the one
   * this version describes.
   *
   * <p>vcyclist 6.17 finds climbs the earlier detector dropped and did <b>not</b> bump it: the
   * climbs are detected again from the stored points of every track by {@link ClimbsBackfill}
   * (docs/LEDGER_*.md API-352), which costs no call and no rebuild. A later change of the climbs
   * alone goes the same way ({@link GpxTrack#CLIMBS_VERSION}).
   *
   * <p>The named passes, saddles and peaks along the track are <b>not</b> part of it: they have a
   * version of their own ({@link NamedFeaturesDocument#VERSION}) and a backfill that rewrites no
   * file and pushes nothing to the GPS services (docs/LEDGER_*.md API-281).
   */
  public static final int VERSION = 3;

  /** The widest gap sent to the service: a third of its 150 m smoothing window. */
  static final double SENT_MAX_GAP_M = 50.0;

  /**
   * Under this length, a track is not sent: the service refuses fewer than two distinct points (a
   * 400), and a degenerate line has no profile worth asking for. It still needs an altitude, as a
   * planner source carries 0 m: it is read at its first point, with {@link #PROBE_M}.
   */
  static final double MIN_LENGTH_M = 1.0;

  /** The length of the line sent to read the altitude of a degenerate track. */
  static final double PROBE_M = 10.0;

  /** The smoothing applied on the fallback path, the service's {@code smoothing_m}. */
  private static final double FALLBACK_SMOOTHING_M = RouteDetailsOptions.SMOOTHING_M;

  private static final Logger LOG = Logger.getLogger(GpxPipeline.class);

  /** Package-private so that a plain unit test can set the test fake. */
  @Inject RouteDetailsGateway routeDetails;

  /**
   * Whether an {@code HD} track of a team route asks for the street edges of the same call (docs/
   * LEDGER_*.md API-198): the way back without redeploying, like {@code pedalons.surface.enabled}.
   * The gateway still leaves the option out when the service does not announce api 1.7.
   */
  @ConfigProperty(name = "pedalons.network-edges.enabled", defaultValue = "true")
  boolean edgesEnabled = true;

  /**
   * Whether a track's call also asks for the named passes, saddles and peaks along it, which name
   * its climbs (docs/LEDGER_*.md API-281): the way back without redeploying. The gateway still
   * leaves the option out when the service does not announce them (api 1.18, table loaded).
   */
  @ConfigProperty(name = "pedalons.named-features.enabled", defaultValue = "true")
  boolean namedFeaturesEnabled = true;

  /**
   * Runs the full pipeline on {@code source}, returning a new path. Never throws on an elevation
   * failure: an IGN tile that cannot be read is served from Mapterhorn by the service (and counted
   * in {@link Processed#fallbackAfterErrorKm}); a call that fails keeps the original elevations and
   * the rest of the pipeline still runs.
   *
   * @param name only used for logging, so a failure can be traced back to a track
   * @param quality {@code FAST} asks the service's {@code fast} profile (Mapterhorn only), {@code
   *     HD} its {@code full} one (IGN LiDAR HD with Mapterhorn as fallback, bridge decks ridden);
   *     everything after the elevations is identical
   */
  public Path process(Path source, String name, ElevationQuality quality) {
    return processReported(source, name, quality).path();
  }

  /**
   * A processed path and how much of it the elevation source failed to serve.
   *
   * @param fallbackAfterErrorKm kilometres read from a fallback because the preferred source
   *     errored: the service's {@code quality.terrain[]} ranges flagged {@code
   *     fallback_after_error} plus its {@code elevation_unavailable} ranges (docs/LEDGER_*.md
   *     API-150); the whole length of the track when the call failed and the original elevations
   *     were kept. Zero means the requested quality was really obtained (docs/LEDGER_*.md API-131).
   * @param surface what the answer says of the surface along {@code path}, when it was asked for
   *     and the service answered; null otherwise
   * @param edges the street edges of the same answer (docs/LEDGER_*.md API-198), when they were
   *     asked for and the service answered; null otherwise. A track too short to be sent has an
   *     answer without edges.
   * @param namedFeatures the named passes, saddles and peaks of the same answer (docs/LEDGER_*.md
   *     API-281), when they were asked for and the service answered; null otherwise (never asked,
   *     service without them, call failed)
   */
  public record Processed(
      Path path,
      double fallbackAfterErrorKm,
      @Nullable RouteSurfaceAnswer surface,
      @Nullable NetworkEdgesAnswer edges,
      @Nullable NamedFeaturesDocument namedFeatures) {

    public Processed(
        Path path,
        double fallbackAfterErrorKm,
        @Nullable RouteSurfaceAnswer surface,
        @Nullable NetworkEdgesAnswer edges) {
      this(path, fallbackAfterErrorKm, surface, edges, null);
    }

    public Processed(Path path, double fallbackAfterErrorKm, @Nullable RouteSurfaceAnswer surface) {
      this(path, fallbackAfterErrorKm, surface, null, null);
    }

    public Processed(Path path, double fallbackAfterErrorKm) {
      this(path, fallbackAfterErrorKm, null, null, null);
    }
  }

  /** {@link #process}, keeping the part of the elevation report the HD catch-up decides on. */
  public Processed processReported(Path source, String name, ElevationQuality quality) {
    return processReported(source, name, quality, false);
  }

  /**
   * {@link #processReported(Path, String, ElevationQuality)} that can also keep the surface, read
   * from the same answer as the profile (docs/LEDGER_*.md API-150): one call, no second one.
   *
   * @param withSurface for an {@code HD} track, asks the {@code typology} section and fills {@link
   *     Processed#surface()}; ignored for {@code FAST}, the surface coming with the HD profile
   */
  public Processed processReported(
      Path source, String name, ElevationQuality quality, boolean withSurface) {
    return processReported(source, name, quality, withSurface, false);
  }

  /**
   * As {@link #processReported(Path, String, ElevationQuality, boolean)}, also keeping the street
   * edges of the same {@code full} call (docs/LEDGER_*.md API-198, lot 1).
   *
   * @param withEdges for an {@code HD} track and while {@code pedalons.network-edges.enabled} is
   *     on, asks {@code options.edges} and the {@code typology} section (whose segments say what
   *     stayed unmatched), and fills {@link Processed#edges()}; ignored for {@code FAST}, which
   *     the HD catch-up replaces minutes later. Missing edges never fail the profile.
   */
  public Processed processReported(
      Path source, String name, ElevationQuality quality, boolean withSurface, boolean withEdges) {
    return processReported(source, name, quality, withSurface, withEdges, false);
  }

  /**
   * As {@link #processReported(Path, String, ElevationQuality, boolean, boolean)}, also keeping the
   * named passes, saddles and peaks of the same call (docs/LEDGER_*.md API-281).
   *
   * @param withNamedFeatures while {@code pedalons.named-features.enabled} is on, asks {@code
   *     options.named_features} in {@code FAST} <b>and</b> {@code HD}, so that the quick save
   *     already names the climbs, and fills {@link Processed#namedFeatures()}. They never fail the
   *     profile: an unusable answer gives none.
   */
  public Processed processReported(
      Path source,
      String name,
      ElevationQuality quality,
      boolean withSurface,
      boolean withEdges,
      boolean withNamedFeatures) {
    boolean surface = withSurface && quality == ElevationQuality.HD;
    boolean edges = withEdges && edgesEnabled && quality == ElevationQuality.HD;
    boolean named = withNamedFeatures && namedFeaturesEnabled;
    DenseResult dense = processDense(source, name, quality, surface, edges, named);
    if (!surface) {
      Path simplified = PathSimplifierJvm.simplify(dense.path(), 3.0, 3.0);
      LOG.debugv("Simplified {0} to {1} points (Douglas-Peucker)", name, simplified.getSize());
      return new Processed(
          simplified,
          dense.fallbackAfterErrorKm(),
          null,
          dense.edges(),
          placesNearClimbs(dense.namedFeatures(), simplified));
    }
    // The same path as simplify, which delegates to it: the indices are what anchors the surface
    PathSimplifier.Simplified simplified =
        PathSimplifierJvm.simplifyWithIndices(dense.path(), 3.0, 3.0);
    LOG.debugv(
        "Simplified {0} to {1} points (Douglas-Peucker)", name, simplified.getPath().getSize());
    return new Processed(
        simplified.getPath(),
        dense.fallbackAfterErrorKm(),
        surfaceOf(dense, simplified, name),
        dense.edges(),
        placesNearClimbs(dense.namedFeatures(), simplified.getPath()));
  }

  /**
   * {@code named} with its places pruned to the ends of the climbs of {@code path}, the processed
   * path the caller detects its climbs on (docs/LEDGER_*.md API-282). Never fails the profile: an
   * error keeps no place.
   */
  private @Nullable NamedFeaturesDocument placesNearClimbs(
      @Nullable NamedFeaturesDocument named, Path path) {
    if (named == null) {
      return null;
    }
    try {
      return NamedFeaturesDocuments.nearClimbs(named, climbs(path), trackPoints(path));
    } catch (RuntimeException e) {
      LOG.errorf(e, "Places near the climbs unreadable, none kept");
      return NamedFeaturesDocuments.nearClimbs(named, List.of(), List.of());
    }
  }

  private static List<GpxTrack.TrackPoint> trackPoints(Path path) {
    List<GpxTrack.TrackPoint> points = new ArrayList<>(path.getSize());
    for (int i = 0; i < path.getSize(); i++) {
      points.add(
          new GpxTrack.TrackPoint(
              path.latitudeDeg(i), path.longitudeDeg(i), path.elevation(i), path.distance(i)));
    }
    return points;
  }

  /**
   * The street edges of {@code raw} alone, for the backfill (docs/LEDGER_*.md API-198, lot 1): one
   * {@code full} call on the same densified line as the profile's, the edges and the typology
   * asked for, nothing else kept. Unlike the profile path it <b>throws</b> on a failed call or an
   * answer without edges, so that the request is retried; a track too short to be sent answers
   * {@link NetworkEdgesAnswer#tooShort}.
   *
   * @throws RouteDetailsException when the call failed
   * @throws IllegalStateException when the answer carries no {@code edges}
   */
  public NetworkEdgesAnswer edgesOf(Path raw, String name) {
    if (raw.getSize() < 2 || raw.getTotalDistance() < MIN_LENGTH_M) {
      return NetworkEdgesAnswer.tooShort(raw.getTotalDistance());
    }
    RouteDetailsTrack.Sent sent = RouteDetailsTrack.densify(raw, SENT_MAX_GAP_M);
    RouteDetailsResponse response =
        routeDetails.details(sent.lat(), sent.lon(), RouteDetailsOptions.edgesOnly());
    NetworkEdgesAnswer answer = NetworkEdgesAnswer.of(response);
    if (answer == null || answer.dropped()) {
      throw new IllegalStateException("osm-route-details answered no edges for " + name);
    }
    return answer;
  }

  /**
   * The named passes, saddles and peaks along {@code points}, for the backfill (docs/LEDGER_*.md
   * API-281): one {@code fast} call on the <b>stored</b> points, the summary only, no file read or
   * rewritten. The points are not densified: the search is geometric and the stored points are
   * about 90 m apart. A track too short to be sent answers {@link
   * NamedFeaturesDocument#tooShort}; a service that serves none, or whose answer carries no list,
   * gives null (try again later).
   *
   * @param climbs the stored climbs of the track, detected on {@code points}: the places kept are
   *     those near their ends (docs/LEDGER_*.md API-282)
   * @throws RouteDetailsException when the call failed: the backfill decides what to do of it
   */
  public @Nullable NamedFeaturesDocument namedFeaturesOf(
      List<GpxTrack.TrackPoint> points, List<ClimbData> climbs, String name) {
    Instant now = Instant.now();
    if (points.size() < 2 || length(points) < MIN_LENGTH_M) {
      return NamedFeaturesDocument.tooShort(now);
    }
    double[] lat = new double[points.size()];
    double[] lon = new double[points.size()];
    for (int i = 0; i < lat.length; i++) {
      lat[i] = points.get(i).lat();
      lon[i] = points.get(i).lng();
    }
    RouteDetailsResponse response =
        routeDetails.details(lat, lon, RouteDetailsOptions.namedFeaturesOnly());
    NamedFeaturesDocument document =
        NamedFeaturesDocuments.from(response, RouteDetailsProfile.FAST.value(), now);
    if (document == null) {
      LOG.debugf("osm-route-details answered no named features for %s", name);
      return null;
    }
    // The stored climbs were detected on these very points
    return NamedFeaturesDocuments.nearClimbs(document, climbs, points);
  }

  /**
   * The typology along {@code points}, for the backfill of the road classes (docs/LEDGER_*.md
   * API-337): one {@code fast} call on the <b>stored</b> points, no file read or rewritten, no
   * elevation kept. The anchors of the answer are the stored points, so its distances are read on
   * the track as it is stored.
   *
   * @return null when the answer carries no segments or no points
   * @throws RouteDetailsException when the call failed: the backfill decides what to do of it
   */
  public @Nullable RouteSurfaceAnswer typologyOf(List<GpxTrack.TrackPoint> points) {
    double[] lat = new double[points.size()];
    double[] lon = new double[points.size()];
    for (int i = 0; i < lat.length; i++) {
      lat[i] = points.get(i).lat();
      lon[i] = points.get(i).lng();
    }
    RouteDetailsResponse response =
        routeDetails.details(lat, lon, RouteDetailsOptions.roadClassesOnly());
    if (response.segments() == null || response.points() == null) {
      return null;
    }
    List<RouteDetailsResponse.OutputPoint> kept =
        response.points().stream().filter(p -> !p.isInserted()).toList();
    if (kept.isEmpty()) {
      return null;
    }
    double start = points.getFirst().dist();
    double[] answerM = new double[kept.size()];
    double[] storedM = new double[kept.size()];
    for (int k = 0; k < answerM.length; k++) {
      answerM[k] = kept.get(k).dM();
      storedM[k] = points.get(kept.get(k).index()).dist() - start;
    }
    return new RouteSurfaceAnswer(response.segments(), answerM, storedM, null, true);
  }

  private static double length(List<GpxTrack.TrackPoint> points) {
    return points.getLast().dist() - points.getFirst().dist();
  }

  /** What {@code dense} says of the surface of its simplified path, null when it says nothing. */
  private static @Nullable RouteSurfaceAnswer surfaceOf(
      DenseResult dense, PathSimplifier.Simplified simplified, String name) {
    RouteDetailsTrack.Dense answer = dense.answer();
    if (answer == null) {
      return null;
    }
    Path path = simplified.getPath();
    if (dense.probed()) {
      return RouteSurfaceAnswer.degenerate(
          path.getTotalDistance(), answer.dataVersions(), answer.complete());
    }
    List<RouteDetailsResponse.Segment> segments = answer.segments();
    if (segments == null) {
      LOG.warnf("osm-route-details answered no segments for %s, no surface", name);
      return null;
    }
    return answer.surfaceAnswer(segments, simplified.getIndices(), path);
  }

  /**
   * A processed path with, for each of its points, the ascent accumulated up to it (the service's
   * {@code gain_cum_m}, or vcyclist's dead-band {@link ElevationGainJvm#cumulativeGain} on the
   * fallback path).
   *
   * @param climb one value per point of {@code processed.path()}: non-decreasing, first 0, last the
   *     path's reported ascent
   */
  public record ProcessedWithClimb(Processed processed, double[] climb) {}

  /**
   * {@link #processReported} that also keeps the cumulative ascent of every retained point: the
   * same points, the same ascent, plus what the planner needs to cut a piece out of the track and
   * still know its ascent.
   */
  public ProcessedWithClimb processWithClimb(Path source, String name, ElevationQuality quality) {
    DenseResult dense = processDense(source, name, quality, false, false);
    PathSimplifier.Simplified simplified =
        PathSimplifierJvm.simplifyWithIndices(dense.path(), 3.0, 3.0);
    double[] climb = RouteDetailsTrack.pick(dense.climb(), simplified.getIndices());
    LOG.debugv(
        "Simplified {0} to {1} points (Douglas-Peucker)", name, simplified.getPath().getSize());
    return new ProcessedWithClimb(
        new Processed(simplified.getPath(), dense.fallbackAfterErrorKm()), climb);
  }

  /**
   * The elevated, smoothed and measured path before the simplification, with the cumulative ascent
   * of each of its points.
   *
   * @param answer the answer {@code path} comes from, null when the original elevations were kept
   * @param probed whether {@code answer} is that of a probe of the elevation, sent in place of a
   *     degenerate track: its points are not those of {@code path}
   * @param edges the street edges of the answer, when asked for and given
   * @param namedFeatures the named features of the answer, when asked for and given
   */
  private record DenseResult(
      Path path,
      double[] climb,
      double fallbackAfterErrorKm,
      RouteDetailsTrack.@Nullable Dense answer,
      boolean probed,
      @Nullable NetworkEdgesAnswer edges,
      @Nullable NamedFeaturesDocument namedFeatures) {

    /** The original elevations kept. */
    DenseResult(Path path, double[] climb, double fallbackAfterErrorKm) {
      this(path, climb, fallbackAfterErrorKm, null, false, null, null);
    }
  }

  /** A usable answer and what it carried besides the profile. */
  private record Answered(
      RouteDetailsTrack.Dense dense,
      @Nullable NetworkEdgesAnswer edges,
      @Nullable NamedFeaturesDocument namedFeatures) {}

  private DenseResult processDense(
      Path source, String name, ElevationQuality quality, boolean withSurface, boolean withEdges) {
    return processDense(source, name, quality, withSurface, withEdges, false);
  }

  private DenseResult processDense(
      Path source,
      String name,
      ElevationQuality quality,
      boolean withSurface,
      boolean withEdges,
      boolean withNamedFeatures) {
    if (source.getSize() == 0) {
      return fallback(source, 0.0, false);
    }
    RouteDetailsProfile profile =
        quality == ElevationQuality.FAST ? RouteDetailsProfile.FAST : RouteDetailsProfile.FULL;
    double wholeKm = Math.max(source.getTotalDistance() / 1000.0, Double.MIN_VALUE);
    if (source.getSize() < 2 || source.getTotalDistance() < MIN_LENGTH_M) {
      Answered probed =
          read(RouteDetailsTrack.probe(source, PROBE_M), name, profile, false, false, false);
      if (probed == null) {
        return fallback(source, wholeKm, false);
      }
      RouteDetailsTrack.Dense probe = probed.dense();
      Path flat = RouteDetailsTrack.flat(source, probe.path());
      ElevationGainJvm.annotate(flat);
      // Too short for a document of edges: one without any, so that nothing asks again
      return new DenseResult(
          flat,
          ElevationGainJvm.cumulativeGain(flat),
          probe.fallbackAfterErrorKm(),
          probe,
          true,
          withEdges ? NetworkEdgesAnswer.tooShort(source.getTotalDistance()) : null,
          // The probe is not the track: nothing near it is worth naming a climb
          withNamedFeatures ? NamedFeaturesDocument.tooShort(Instant.now()) : null);
    }
    Answered answered =
        read(
            RouteDetailsTrack.densify(source, SENT_MAX_GAP_M),
            name,
            profile,
            withSurface,
            withEdges,
            withNamedFeatures);
    if (answered == null) {
      return fallback(source, wholeKm, true);
    }
    RouteDetailsTrack.Dense dense = answered.dense();
    return new DenseResult(
        dense.path(),
        dense.climb(),
        dense.fallbackAfterErrorKm(),
        dense,
        false,
        answered.edges(),
        answered.namedFeatures());
  }

  /**
   * The answer for {@code sent}, or null, logged, when the call failed or the answer is unusable.
   */
  private @Nullable Answered read(
      RouteDetailsTrack.Sent sent,
      String name,
      RouteDetailsProfile profile,
      boolean withSurface,
      boolean withEdges,
      boolean withNamedFeatures) {
    try {
      RouteDetailsResponse response =
          routeDetails.details(
              sent.lat(), sent.lon(), options(profile, withSurface, withEdges, withNamedFeatures));
      RouteDetailsTrack.Dense dense = RouteDetailsTrack.toDense(sent.lat(), sent.lon(), response);
      logAnswer(response, dense, name, sent.size());
      NetworkEdgesAnswer edges = null;
      if (withEdges) {
        try {
          edges = edgesIn(response, name);
        } catch (RuntimeException ex) {
          LOG.errorf(ex, "Street edges of %s unreadable, the profile is kept", name);
        }
      }
      NamedFeaturesDocument named = null;
      if (withNamedFeatures) {
        try {
          named = NamedFeaturesDocuments.from(response, profile.value(), Instant.now());
        } catch (RuntimeException ex) {
          // The names never fail the profile
          LOG.errorf(ex, "Named features of %s unreadable, the profile is kept", name);
        }
      }
      return new Answered(dense, edges, named);
    } catch (RouteDetailsException e) {
      if (e.kind() == RouteDetailsException.Kind.BUG) {
        LOG.errorf(
            e,
            "Elevation (osm-route-details, %s) failed for %s, original elevations kept",
            profile.value(),
            name);
      } else {
        LOG.warnf(
            "Elevation (osm-route-details, %s) failed for %s, original elevations kept: %s",
            profile.value(), name, e.getMessage());
      }
    } catch (RuntimeException e) {
      // The slicer, the stitcher or the conversion refused the line or the answer: a bug
      LOG.errorf(
          e,
          "Elevation (osm-route-details, %s) unusable for %s, original elevations kept",
          profile.value(),
          name);
    }
    return null;
  }

  /**
   * The request of {@code profile}. One place, so that the surface widens the sections of the same
   * {@code full} call rather than making a second one. {@code FAST} never asks for it: the HD
   * catch-up that follows does.
   *
   * @param withSurface all three sections, the {@code typology} included
   * @param withEdges {@code options.edges}, and the typology too: its segments say what stayed
   *     unmatched
   * @param withNamedFeatures {@code options.named_features}: the gateway leaves it out when the
   *     service does not serve them
   */
  private static RouteDetailsOptions options(
      RouteDetailsProfile profile,
      boolean withSurface,
      boolean withEdges,
      boolean withNamedFeatures) {
    // accept_partial in fast only: Mapterhorn elevations rather than a 503 when the typology is
    // down; in full, an outage is a 503 and the catch-up retries it
    RouteDetailsOptions options =
        RouteDetailsOptions.of(profile, profile == RouteDetailsProfile.FAST);
    RouteDetailsOptions sections =
        withSurface || withEdges
            ? options
            : options.withSections(
                List.of(RouteDetailsSection.ELEVATION, RouteDetailsSection.SUMMARY));
    RouteDetailsOptions withEdgesAsked = withEdges ? sections.withEdges(true) : sections;
    return withNamedFeatures ? withEdgesAsked.withNamedFeatures(true) : withEdgesAsked;
  }

  /**
   * The edges of an answer asked with them, null (and logged) when it carries none: the gateway
   * leaves the option out of a request to a service below api 1.7, which is no failure.
   */
  private @Nullable NetworkEdgesAnswer edgesIn(RouteDetailsResponse response, String name) {
    NetworkEdgesAnswer answer = NetworkEdgesAnswer.of(response);
    if (answer != null && answer.dropped()) {
      LOG.warnf("Street edges of %s dropped by the stitcher, none stored", name);
    } else if (answer == null) {
      if (routeDetails.supportsEdges()) {
        LOG.warnf("osm-route-details answered no edges for %s though it announces them", name);
      } else {
        LOG.debugf("osm-route-details serves no edges, none stored for %s", name);
      }
    }
    return answer;
  }

  /** For the tests: flips the switch of {@code pedalons.network-edges.enabled}. */
  public void setEdgesEnabledForTest(boolean enabled) {
    this.edgesEnabled = enabled;
  }

  /** For the tests: flips the switch of {@code pedalons.named-features.enabled}. */
  public void setNamedFeaturesEnabledForTest(boolean enabled) {
    this.namedFeaturesEnabled = enabled;
  }

  /** Whether a call asks for named features and the service serves them (api 1.18, table loaded). */
  public boolean namedFeaturesAvailable() {
    return namedFeaturesEnabled && routeDetails.namedFeaturesEnabled();
  }

  /** Whether the service gives the classes of the roads (api 1.20). */
  public boolean roadClassesAvailable() {
    return routeDetails.supportsRoadClass();
  }

  /** Whether an {@code HD} call asks for edges and the service announces them (api 1.7). */
  public boolean edgesAvailable() {
    return edgesEnabled && routeDetails.supportsEdges();
  }

  /**
   * The pre-API-150 behaviour on failure: the original elevations, resampled to the vcyclist grid
   * ({@link GpxLimits#RESAMPLING_STEP_METERS}), smoothed over 150 m and measured by vcyclist's
   * dead band. Not resampled for a degenerate line, which keeps its points.
   */
  private static DenseResult fallback(Path source, double fallbackKm, boolean resample) {
    double step = GpxLimits.RESAMPLING_STEP_METERS;
    Path p =
        resample
            ? PointPerDistance.INSTANCE.computeOnePointPerDistance(source, step / 2.0, step)
            : source;
    p = ElevationStepJvm.smoothElevation(p, FALLBACK_SMOOTHING_M);
    ElevationGainJvm.annotate(p);
    return new DenseResult(p, ElevationGainJvm.cumulativeGain(p), fallbackKm);
  }

  /** Detects the climbs of an already-processed path, in the frozen JSONB shape. */
  public List<ClimbData> climbs(Path path) {
    return ClimbDetectorJvm.detect(path).stream().map(ClimbData::from).toList();
  }

  /**
   * The climbs of a stored track, detected on its points as {@link #climbs(Path)} did on the path
   * they come from. Their distances are the stored ones, which the climbs are matched to the points
   * by.
   */
  public List<ClimbData> climbsOf(List<GpxTrack.TrackPoint> points) {
    List<CoordinatesElevation> coordinates = new ArrayList<>(points.size());
    for (GpxTrack.TrackPoint p : points) {
      coordinates.add(new LatLonElevation(p.lat(), p.lng(), p.ele()));
    }
    Path path = PathJvm.fromCoordinates(coordinates);
    for (int i = 0; i < points.size(); i++) {
      path.setDistance(i, points.get(i).dist());
    }
    return climbs(path);
  }

  /**
   * The answer's identity and figures at debug level; the warnings that say the profile is
   * knowingly degraded (a source down, a range without data or typology) at warn, the routine ones
   * at debug.
   */
  private static void logAnswer(
      RouteDetailsResponse response, RouteDetailsTrack.Dense dense, String name, int sentPoints) {
    if (LOG.isDebugEnabled()) {
      RouteDetailsResponse.Meta meta = response.meta();
      LOG.debugv(
          "Elevation of {0} (osm-route-details, profile {1}, rules {2}, {3}): {4} points sent,"
              + " {5} answered, D+ {6} m, fallback {7} km",
          name,
          meta == null ? null : meta.profile(),
          meta == null ? null : meta.rulesVersion(),
          response.status(),
          sentPoints,
          dense.path().getSize(),
          Math.round(dense.path().getReportedElevationGain()),
          dense.fallbackAfterErrorKm());
    }
    if (dense.interpolatedM() > 0) {
      LOG.warnf(
          "Elevation of %s: %.1f km without elevation, interpolated",
          name, dense.interpolatedM() / 1000.0);
    }
    RouteDetailsResponse.Quality quality = response.quality();
    if (quality == null || quality.warnings() == null) {
      return;
    }
    for (RouteDetailsResponse.Warning w : quality.warnings()) {
      if (w.code() != null && RouteDetailsTrack.DEGRADED_WARNINGS.contains(w.code())) {
        LOG.warnf(
            "Elevation of %s: %s [%s-%s m] %s", name, w.code(), w.fromM(), w.toM(), w.message());
      } else {
        LOG.debugv(
            "Elevation of {0}: {1} [{2}-{3} m] {4}",
            name, w.code(), w.fromM(), w.toM(), w.message());
      }
    }
  }
}

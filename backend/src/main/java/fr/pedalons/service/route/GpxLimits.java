package fr.pedalons.service.route;

import fr.pedalons.common.GeoDistance;
import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.dto.error.ErrorCode;
import io.github.glandais.engine.gpx.GpxDocument;
import io.github.glandais.engine.gpx.GpxToPathJvm;
import io.github.glandais.engine.path.Path;
import java.util.List;

/**
 * Bounds on what the GPX pipeline accepts, so that a request cannot make it allocate without limit
 * (docs/LEDGER_*.md SEC-6, audit M3).
 *
 * <p>The pipeline densifies every track to a point every 50 m at most before sending it to
 * osm-route-details, and resamples it to one point every 5 to {@value #RESAMPLING_STEP_METERS} m
 * when that call fails ({@link GpxPipeline}, docs/LEDGER_*.md API-150): either way the number of
 * points it allocates follows the <em>distance</em> of the track, not the size of the request. A handful of points far apart (or a GPX file of a few KB) would
 * otherwise produce millions of interpolated points. Hence three bounds, each checked before the
 * resampling allocates:
 *
 * <ul>
 *   <li>{@link #MAX_GPX_SIZE_BYTES}: an uploaded file, on every HTTP route that takes one (GPX
 *       tools create, update and merge — whose files are also bound together by {@link
 *       #MAX_MERGE_TOTAL_BYTES} —, team route create and update), through {@code api.gpx.GpxUploads}, and
 *       a GPX or FIT attached to content, in {@code AssetService} (docs/LEDGER_*.md SEC-46). The
 *       biketeam migration reads its files server to server and is not bound by it — the distance
 *       bound below still applies to it;
 *   <li>{@link #MAX_PLANNER_POINTS}: the planner points of a JSON request ({@code @Size} on the DTO
 *       lists), every one of them inside the WGS84 bounds ({@code GeoPoint});
 *   <li>{@link #MAX_TRACK_DISTANCE_METERS}: the summed length of all the tracks of a GPX, whatever
 *       its source, so at worst 400 000 to 800 000 resampled points at 352 bytes each (vcyclist 6.5.0) on
 *       the fallback path, about 80 000 densified points sent otherwise —
 *       a few hundred MB at worst, transient.
 * </ul>
 *
 * <p>The values fit real cycling: 4 000 km covers an ultra-distance event in one file (Paris-Brest-
 * Paris 1 200 km, London-Edinburgh-London 1 500 km), and a longer journey is a trip made of several
 * stage routes; a route drawn with the planner carries a few thousand points per hundred km.
 * Raising {@link #MAX_TRACK_DISTANCE_METERS} raises the memory one request may take on the shared
 * backend in the same proportion.
 */
public final class GpxLimits {

  /**
   * The widest gap the pipeline leaves between two points when it falls back on the original
   * elevations ({@link GpxPipeline}, the service call having failed), the narrowest being half of
   * it. Not above 10 m: past it, vcyclist warns, the ramps of a bridge deck or a
   * tunnel fall between two points.
   */
  public static final double RESAMPLING_STEP_METERS = 10.0;

  /**
   * Well under {@code quarkus.http.limits.max-body-size}, which is a global ceiling rather than a
   * per-upload guard. A 10 MB GPX is already several hundred thousand points.
   */
  public static final long MAX_GPX_SIZE_BYTES = 10L * 1024 * 1024;

  /** Summed length of all the tracks of one GPX: 4 000 km, at most about 800 000 resampled points. */
  public static final double MAX_TRACK_DISTANCE_METERS = 4_000_000.0;

  /**
   * Planner points in one request. The planner sends the routed, simplified geometry: one point
   * every 40 m over the longest accepted track is still well under this.
   */
  public static final int MAX_PLANNER_POINTS = 100_000;

  /**
   * Waypoints of a route, in a request and in an import (docs/LEDGER_*.md WEB-100, C3c). Beyond it
   * an import keeps the first ones. To confirm against production before freezing it: {@code select
   * max(c) from (select count(*) c from gpx_waypoints group by route_id) t}.
   */
  public static final int MAX_WAYPOINTS = 500;

  /**
   * Longest straight line the elevation endpoint reads (docs/LEDGER_*.md WEB-100, B1b): 100 km, a
   * point every 30 m after the densification.
   */
  public static final double MAX_STRAIGHT_LINE_METERS = 100_000.0;

  /**
   * Summed length of the straight lines of one elevation request, checked before any elevation is
   * read: 200 km is about 20 000 dense points at 352 bytes each, some 7 MB, transient.
   */
  public static final double MAX_STRAIGHT_LINES_TOTAL_METERS = 200_000.0;

  /** Straight lines in one elevation request. */
  public static final int MAX_STRAIGHT_LINES = 50;

  /** The one version of the planner state format this release reads (docs/LEDGER_*.md WEB-100, C4a). */
  public static final int PLANNER_STATE_VERSION = 1;

  /**
   * Pieces in one planner state: a control point every 100 m over 200 km. Junctions are one more.
   */
  public static final int MAX_PLANNER_PIECES = 2_000;

  /**
   * Unpaved runs in one routed piece (C1a): disjoint and non-adjacent, so at most one per two edges
   * of a piece of {@link #MAX_PLANNER_POINTS} points.
   */
  public static final int MAX_PLANNER_UNPAVED_SPANS = MAX_PLANNER_POINTS / 2;

  /** Source tracks in one planner state: C4a writes at most one, the rest is room for later. */
  public static final int MAX_PLANNER_SOURCES = 8;

  /**
   * Summed length of every string of a planner state ({@code line}, {@code ele}, {@code climb},
   * {@code shape}): the worst case of the lines alone (100 000 routed points and 100 000 source
   * points) is about 1.6 MB; this also bounds the cost of decoding. Not raised for the raw shapes
   * (docs/LEDGER_*.md API-149, phase C): a 200 km route drawn with the router is 10 to 25 000 raw
   * points, some 100 to 200 KB, and a client past this drops its shapes rather than its save.
   */
  public static final int MAX_PLANNER_STATE_CHARS = 2_000_000;

  /**
   * Raw points ({@code shape}) a planner state decodes, all of them together (docs/LEDGER_*.md
   * API-149, phase C). A shape past it is ignored, not refused: its piece falls back on its line.
   */
  public static final int MAX_PLANNER_SHAPE_POINTS = MAX_PLANNER_POINTS;

  /**
   * Points of the track a planner state derives once its pieces are taken from their raw shapes:
   * an imported piece cut out of a raw source may repeat it. A piece whose raw interior would go
   * past it keeps its line.
   */
  public static final int MAX_PLANNER_DERIVED_POINTS = 2 * MAX_PLANNER_POINTS;

  /** Fewest GPX files one merge takes: merging a single file is just an upload. */
  public static final int MIN_MERGE_FILES = 2;

  /** Most GPX files one merge takes. Their summed size is bound by {@link #MAX_MERGE_TOTAL_BYTES}. */
  public static final int MAX_MERGE_FILES = 10;

  /**
   * Summed size of all the files of one merge: the same as one upload, so that a merge never feeds
   * the pipeline more raw points than a single file may (SEC-6) — the distance bound only limits
   * the resampled output. Well under {@code quarkus.http.limits.max-body-size} too, so a merge
   * near the bound gets {@code FILE_TOO_LARGE} rather than a bare 413 from Vert.x.
   */
  public static final long MAX_MERGE_TOTAL_BYTES = MAX_GPX_SIZE_BYTES;

  /**
   * Most tracks (all files together) one merge orders. The exact ordering is a dynamic programme in
   * O(2<sup>n</sup>·n²) time and O(2<sup>n</sup>·n) memory: 16 tracks are about 70 million steps and
   * 24 MB, transient; each extra track doubles both.
   */
  public static final int MAX_MERGE_TRACKS = 16;

  /**
   * Slowest average speed (km/h) a GPX preview accepts. A real bound and not just {@code @Positive}:
   * the weather derives the passage times from it by dividing, and a speed near zero pushes them
   * past what PostgreSQL stores, which would stop the planner pass for every ride of the platform
   * (docs/LEDGER_*.md API-153). 10 km/h is a slow ride, not a walk.
   */
  public static final int MIN_AVERAGE_SPEED_KMH = 10;

  /** Fastest average speed (km/h) a GPX preview accepts; also rules out {@code Infinity}. */
  public static final int MAX_AVERAGE_SPEED_KMH = 60;

  /**
   * Most dated previews to come one account may hold. Each asks the shared weather cache for one
   * cell per forecast point of its track (one every {@code pedalons.weather.sample-step-km}, no cap),
   * so this bounds what one account takes from the daily provider budget (docs/LEDGER_*.md SEC-48).
   *
   * <p>The number is written in full in the texts people read, to change with it: {@code
   * errors.api.PREVIEW_UPCOMING_DATED_LIMIT_REACHED} in the site's and the app's catalogues
   * ({@code frontend/src/locales}, {@code mobile/assets/l10n}) and the help page {@code
   * gpx-tools} (docs/LEDGER_*.md WEB-133).
   */
  public static final int MAX_UPCOMING_DATED_PREVIEWS = 20;

  /** Longest text the {@code averageSpeed} form field may be, before it is parsed as a number. */
  public static final int MAX_AVERAGE_SPEED_CHARS = 16;

  private GpxLimits() {}

  /** {@link #checkTracks(List)} on every track (and route) of the document. */
  public static void checkTracks(GpxDocument doc) {
    checkTracks(GpxToPathJvm.tracksAsPaths(doc));
  }

  /**
   * Refuses tracks whose resampling would allocate without bound: a coordinate outside the WGS84
   * bounds (or not a number) is a {@code GPX_FAILURE}, a summed length over {@link
   * #MAX_TRACK_DISTANCE_METERS} a {@code GPX_TOO_LONG}. Linear in the number of points already
   * there, and allocates nothing.
   *
   * <p>The distance is computed here rather than read from the path's derived data, so the check
   * does not depend on whether a given vcyclist factory computed it.
   */
  public static void checkTracks(List<Path> paths) {
    double total = 0.0;
    for (Path path : paths) {
      for (int i = 0; i < path.getSize(); i++) {
        double lat = path.latitudeDeg(i);
        double lng = path.longitudeDeg(i);
        if (!isValidCoordinate(lat, lng)) {
          throw new BusinessException(ErrorCode.GPX_FAILURE);
        }
        if (i > 0) {
          total +=
              GeoDistance.haversineMeters(
                  path.latitudeDeg(i - 1), path.longitudeDeg(i - 1), lat, lng);
        }
      }
      // Checked per track so that a pathological file stops at the first one past the bound.
      // Written as a negation so that a NaN distance is refused too.
      if (!(total <= MAX_TRACK_DISTANCE_METERS)) {
        throw new BusinessException(ErrorCode.GPX_TOO_LONG);
      }
    }
  }

  private static boolean isValidCoordinate(double lat, double lng) {
    return lat >= -90.0 && lat <= 90.0 && lng >= -180.0 && lng <= 180.0;
  }
}

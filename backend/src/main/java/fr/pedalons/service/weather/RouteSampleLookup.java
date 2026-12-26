package fr.pedalons.service.weather;

import fr.pedalons.domain.gpx.GpxPreview.PreviewTrack;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.repository.gpx.GpxPreviewRepository;
import fr.pedalons.repository.gpx.GpxPreviewRepository.PreviewTracks;
import fr.pedalons.repository.route.GpxTrackRepository;
import fr.pedalons.repository.route.GpxTrackRepository.TrackPoints;
import fr.pedalons.repository.route.GpxTrackRepository.TrackRevision;
import io.quarkus.cache.CacheResult;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import java.util.ArrayList;
import java.util.List;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import org.jspecify.annotations.Nullable;

/**
 * The forecast points of a route, cached.
 *
 * <p>Its own bean, like {@code GeocodingLookup}, because {@code @CacheResult} is an interceptor: a
 * call from a sibling method of the same bean would bypass the proxy and never hit the cache. The
 * key is the route's <b>sorted track ids with their versions</b>: a GPX upload replaces the tracks
 * with new rows ({@code RouteService}), and the HD recompute rewrites the points, distance and
 * altitudes of the same rows in place ({@code GpxProcessingService#applyRecompute}), which bumps
 * their {@code @Version}. Either way the key changes, so an entry never keeps the fast profile's
 * altitudes — its elevation bands — and distances once the HD ones are written (docs/LEDGER_*.md
 * API-241). An entry stored under an older version by a read racing the recompute is never asked
 * for again.
 *
 * <p>A miss reads the tracks' {@code track_points} JSON, the only heavy read of the weather, and
 * never writes anything.
 *
 * <p>A GPX preview has no track rows: {@link #previewSamples} samples the JSONB of its row, keyed
 * by the preview and its files revision — every change of its track is a new revision
 * (docs/LEDGER_*.md API-153).
 */
@ApplicationScoped
public class RouteSampleLookup {

  /** A sample this close to the finish is dropped: the finish already says it. */
  static final double MIN_GAP_TO_FINISH_METERS = 5_000;

  @ConfigProperty(name = "pedalons.weather.sample-step-km", defaultValue = "15")
  double sampleStepKm;

  @Inject GpxTrackRepository gpxTrackRepository;
  @Inject GpxPreviewRepository gpxPreviewRepository;

  /**
   * @param sortedTracks the route's tracks, by ascending id — the order they are chained in
   */
  @CacheResult(cacheName = "weather-route-samples")
  public RouteSamples samples(List<TrackRevision> sortedTracks) {
    if (sortedTracks.isEmpty()) {
      return RouteSamples.EMPTY;
    }
    List<List<TrackPoint>> tracks = new ArrayList<>();
    List<Long> ids = sortedTracks.stream().map(TrackRevision::id).toList();
    for (TrackPoints track : gpxTrackRepository.findPointsByIds(ids)) {
      tracks.add(track.points());
    }
    return sample(tracks, sampleStepKm * 1000);
  }

  /**
   * The forecast points of a GPX preview, its tracks chained in the order of the list.
   *
   * @param revision its files revision, 0 for the flat layout. A key whose revision is not the
   *     row's any more (a save raced the caller) is answered empty: it will not be asked again, and
   *     the geometry of a newer revision is never stored under it, since revision and tracks are
   *     read in one query.
   */
  @CacheResult(cacheName = "weather-preview-samples")
  public RouteSamples previewSamples(long previewId, long revision) {
    PreviewTracks stored = gpxPreviewRepository.findTracks(previewId);
    if (stored == null || stored.revision() != revision) {
      return RouteSamples.EMPTY;
    }
    return sample(
        stored.tracks().stream().map(PreviewTrack::trackPoints).toList(), sampleStepKm * 1000);
  }

  /**
   * Samples chained tracks: the start, every {@code stepMeters} of cumulative distance, and the
   * finish, a sample within {@value #MIN_GAP_TO_FINISH_METERS} m of the finish left out (92 km at
   * 15 km: 0, 15, 30, 45, 60, 75, 92).
   *
   * <p>A sample is the first track point at or past its target, with that point's own cumulative
   * distance and altitude — no interpolation. Several tracks are chained in the order given with a
   * continuous distance; the jump between the end of one and the start of the next counts for no
   * distance and no bearing. A track whose altitudes are all zero is taken to have none.
   */
  static RouteSamples sample(List<List<TrackPoint>> tracks, double stepMeters) {
    List<Point> points = chain(tracks);
    if (points.isEmpty()) {
      return RouteSamples.EMPTY;
    }
    double total = points.getLast().distance;

    // Indexes of the sampled points.
    List<Integer> picked = new ArrayList<>();
    picked.add(0);
    int cursor = 0;
    for (int k = 1; k * stepMeters < total - MIN_GAP_TO_FINISH_METERS; k++) {
      double target = k * stepMeters;
      while (cursor < points.size() - 1 && points.get(cursor).distance < target) {
        cursor++;
      }
      if (cursor > picked.getLast() && cursor < points.size() - 1) {
        picked.add(cursor);
      }
    }
    if (points.size() > 1) {
      picked.add(points.size() - 1);
    }

    List<RouteSamples.Sample> samples = new ArrayList<>(picked.size());
    for (int s = 0; s < picked.size(); s++) {
      int from = picked.get(s);
      int to = s + 1 < picked.size() ? picked.get(s + 1) : from;
      double sumCos = 0;
      double sumSin = 0;
      double length = 0;
      for (int i = from; i < to; i++) {
        Point a = points.get(i);
        Point b = points.get(i + 1);
        double l = b.distance - a.distance;
        if (b.trackStart || l <= 0) {
          continue;
        }
        double bearing = Math.toRadians(bearing(a.lat, a.lon, b.lat, b.lon));
        sumCos += l * Math.cos(bearing);
        sumSin += l * Math.sin(bearing);
        length += l;
      }
      Point p = points.get(from);
      samples.add(
          new RouteSamples.Sample(
              s, p.distance, p.lat, p.lon, p.elevation, sumCos, sumSin, length));
    }
    return new RouteSamples(List.copyOf(samples), total);
  }

  /** Initial great-circle bearing from a to b, degrees clockwise from north. */
  static double bearing(double lat1, double lon1, double lat2, double lon2) {
    double phi1 = Math.toRadians(lat1);
    double phi2 = Math.toRadians(lat2);
    double dLambda = Math.toRadians(lon2 - lon1);
    double y = Math.sin(dLambda) * Math.cos(phi2);
    double x =
        Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
    return (Math.toDegrees(Math.atan2(y, x)) + 360) % 360;
  }

  private record Point(
      double lat, double lon, @Nullable Double elevation, double distance, boolean trackStart) {}

  private static List<Point> chain(List<List<TrackPoint>> tracks) {
    List<Point> points = new ArrayList<>();
    double offset = 0;
    for (List<TrackPoint> track : tracks) {
      if (track == null || track.isEmpty()) {
        continue;
      }
      boolean hasElevation = track.stream().anyMatch(p -> p.ele() != 0);
      double first = track.getFirst().dist();
      double last = offset;
      for (int i = 0; i < track.size(); i++) {
        TrackPoint p = track.get(i);
        // Never backwards: a track's cumulative distance is monotonic, but a sanitised import is
        // not something to bet the sampling loop on.
        last = Math.max(last, offset + p.dist() - first);
        points.add(
            new Point(
                p.lat(),
                p.lng(),
                hasElevation ? p.ele() : null,
                last,
                i == 0 && !points.isEmpty()));
      }
      offset = last;
    }
    return points;
  }
}

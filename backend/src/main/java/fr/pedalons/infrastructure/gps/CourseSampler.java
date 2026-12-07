package fr.pedalons.infrastructure.gps;

import fr.pedalons.common.GeoDistance;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.stream.IntStream;
import org.jspecify.annotations.Nullable;

/**
 * Fits a track in what Garmin's Courses API takes (docs/LEDGER_*.md API-252): {@value #MAX_POINTS}
 * points at most, {@value #MAX_SPACING_M} m at most between two of them.
 *
 * <p>A track that has fewer points keeps them all. Otherwise the points that matter most to its
 * line and to its profile are kept (Douglas-Peucker, the deviation being the larger of the
 * horizontal and the vertical one). The long gaps are then filled by interpolation. Both limits
 * cannot hold past {@code 0.8 * MAX_POINTS * MAX_SPACING_M} (800 km): the number of points wins
 * and the spacing grows with the length.
 *
 * <p>The gap between two tracks is left as it is: nothing is ridden there.
 */
final class CourseSampler {

  static final int MAX_POINTS = 10_000;
  static final double MAX_SPACING_M = 100;

  /** The part of the points the filling may take, the rest being for the shape. */
  private static final double FILL_SHARE = 0.8;

  /** Bounds the quadratic worst case of Douglas-Peucker: a track is simplified by such pieces. */
  private static final int CHUNK = 1_000;

  private static final double METERS_PER_DEGREE =
      Math.toRadians(1) * GeoDistance.EARTH_RADIUS_METERS;

  private CourseSampler() {}

  /**
   * @param distance metres from the start, without the gaps between two tracks
   * @param track the index of the track the point belongs to
   */
  record Point(double lat, double lon, @Nullable Double ele, double distance, int track) {

    /** The point at {@code t} (0 to 1) between this one and {@code next}. */
    Point towards(Point next, double t) {
      return new Point(
          lat + t * (next.lat - lat),
          lon + t * (next.lon - lon),
          ele != null && next.ele != null ? (Double) (ele + t * (next.ele - ele)) : ele,
          distance + t * (next.distance - distance),
          track);
    }
  }

  /** At most {@code maxPoints} points, in order, the first and the last of {@code points} kept. */
  static List<Point> sample(List<Point> points, int maxPoints) {
    if (points.size() < 2) {
      return points;
    }
    double length = points.getLast().distance();
    double spacing = Math.max(MAX_SPACING_M, length / (FILL_SHARE * maxPoints));
    List<Point> filled = fill(points, spacing);
    if (filled.size() <= maxPoints) {
      return filled;
    }
    // Filling adds at most length / spacing points, whatever the points kept.
    int kept = Math.max(2, maxPoints - (int) Math.ceil(length / spacing));
    return fill(mostSignificant(points, kept), spacing);
  }

  private static List<Point> fill(List<Point> points, double spacing) {
    List<Point> result = new ArrayList<>(points.size());
    result.add(points.getFirst());
    for (int i = 1; i < points.size(); i++) {
      Point a = points.get(i - 1);
      Point b = points.get(i);
      if (a.track() == b.track()) {
        double gap = GeoDistance.haversineMeters(a.lat(), a.lon(), b.lat(), b.lon());
        int pieces = (int) Math.ceil(gap / spacing);
        for (int p = 1; p < pieces; p++) {
          result.add(a.towards(b, (double) p / pieces));
        }
      }
      result.add(b);
    }
    return result;
  }

  private static List<Point> mostSignificant(List<Point> points, int count) {
    if (points.size() <= count) {
      return points;
    }
    double[] significance = new double[points.size()];
    int start = 0;
    for (int i = 1; i <= points.size(); i++) {
      boolean trackEnds = i == points.size() || points.get(i).track() != points.get(start).track();
      if (trackEnds) {
        rankTrack(points, start, i - 1, significance);
        start = i;
      }
    }
    significance[0] = Double.POSITIVE_INFINITY;
    significance[points.size() - 1] = Double.POSITIVE_INFINITY;
    int[] kept =
        IntStream.range(0, points.size())
            .boxed()
            .sorted(Comparator.comparingDouble((Integer i) -> -significance[i]))
            .limit(count)
            .mapToInt(Integer::intValue)
            .toArray();
    Arrays.sort(kept);
    return Arrays.stream(kept).mapToObj(points::get).toList();
  }

  private static void rankTrack(List<Point> points, int first, int last, double[] significance) {
    significance[first] = Double.MAX_VALUE;
    significance[last] = Double.MAX_VALUE;
    for (int from = first; from < last; from += CHUNK) {
      int to = Math.min(from + CHUNK, last);
      significance[to] = Double.MAX_VALUE;
      rank(points, from, to, Double.MAX_VALUE, significance);
    }
  }

  /** A point never matters more than the one whose choice split its piece. */
  private static void rank(
      List<Point> points, int from, int to, double ceiling, double[] significance) {
    if (to - from < 2) {
      return;
    }
    int farthest = from + 1;
    double max = -1;
    for (int i = from + 1; i < to; i++) {
      double deviation = deviation(points.get(i), points.get(from), points.get(to));
      if (deviation > max) {
        max = deviation;
        farthest = i;
      }
    }
    double value = Math.min(max, ceiling);
    significance[farthest] = value;
    rank(points, from, farthest, value, significance);
    rank(points, farthest, to, value, significance);
  }

  /** How far {@code p} is from the segment, in metres: sideways or in elevation. */
  private static double deviation(Point p, Point a, Point b) {
    double metersPerLon = METERS_PER_DEGREE * Math.cos(Math.toRadians(a.lat()));
    double bx = (b.lon() - a.lon()) * metersPerLon;
    double by = (b.lat() - a.lat()) * METERS_PER_DEGREE;
    double px = (p.lon() - a.lon()) * metersPerLon;
    double py = (p.lat() - a.lat()) * METERS_PER_DEGREE;
    double squared = bx * bx + by * by;
    double t = squared == 0 ? 0 : Math.clamp((px * bx + py * by) / squared, 0.0, 1.0);
    double sideways = Math.hypot(px - t * bx, py - t * by);
    if (p.ele() == null || a.ele() == null || b.ele() == null) {
      return sideways;
    }
    double span = b.distance() - a.distance();
    double along = span <= 0 ? 0 : (p.distance() - a.distance()) / span;
    return Math.max(sideways, Math.abs(p.ele() - a.ele() - along * (b.ele() - a.ele())));
  }
}

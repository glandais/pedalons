package fr.pedalons.service.thumbnail;

import fr.pedalons.domain.asset.TrackExtent;
import java.util.List;
import org.jspecify.annotations.Nullable;

/**
 * Where the tracks will be in a square map thumbnail, computed without drawing it: the extent
 * static-map answers with the picture ({@code squareFrame} in its {@code src/frame.ts}), for the
 * answer of a save that comes before the drawing (docs/LEDGER_*.md OPS-78). Never stored: the
 * extent of a picture is the one static-map measured. {@code MapThumbnailRendererTest} compares the
 * two, so that a change of the service's framing shows.
 */
final class SquareFrame {

  private static final double MAX_LAT = 85.05112878;
  private static final double MAX_ZOOM = 15;
  private static final int TILE = 512;

  private SquareFrame() {}

  /**
   * @param tracks the tracks' points, as {@code [lng, lat]}
   * @param size map pixels the longer side of the extent takes, margin included
   * @param margin fraction of the tracks' longer side left free around them, both sides together
   * @param maxRatio the widest box (width / height) the square fills around the whole extent
   * @param widen the square is at least this many times as wide as the extent
   * @return null when there is no point at all
   */
  static @Nullable TrackExtent extent(
      List<List<double[]>> tracks, int size, double margin, double maxRatio, double widen) {
    double minX = Double.POSITIVE_INFINITY;
    double maxX = Double.NEGATIVE_INFINITY;
    double minY = Double.POSITIVE_INFINITY;
    double maxY = Double.NEGATIVE_INFINITY;
    for (List<double[]> track : tracks) {
      for (double[] point : track) {
        double x = (point[0] + 180) / 360;
        double y = mercatorY(point[1]);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    if (minX > maxX) {
      return null;
    }
    double longest = Math.max(maxX - minX, maxY - minY) * (1 + margin);
    // A single point has no zoom of its own: the closest one
    double zoom =
        longest > 0
            ? Math.clamp(Math.log(size / (TILE * longest)) / Math.log(2), 0, MAX_ZOOM)
            : MAX_ZOOM;
    double scale = TILE * Math.pow(2, zoom);
    double dx = (maxX - minX) * scale;
    double dy = (maxY - minY) * scale;
    // The margin on each side, wider than asked when the zoom was clamped
    double pad = (size - Math.max(dx, dy)) / 2;
    double width = dx + 2 * pad;
    double height = dy + 2 * pad;
    double side = Math.ceil(Math.max(width * widen, height * maxRatio) - 1e-6);
    return new TrackExtent(width / side, height / side);
  }

  /** Normalised mercator y in [0, 1], north at 0. */
  private static double mercatorY(double lat) {
    double phi = Math.toRadians(Math.clamp(lat, -MAX_LAT, MAX_LAT));
    return (1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2;
  }
}

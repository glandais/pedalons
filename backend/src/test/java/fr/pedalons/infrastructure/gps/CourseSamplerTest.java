package fr.pedalons.infrastructure.gps;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.common.GeoDistance;
import fr.pedalons.infrastructure.gps.CourseSampler.Point;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/** The points a Garmin course is sent with (docs/LEDGER_*.md API-252). */
class CourseSamplerTest {

  /** A winding, hilly track: one point every {@code stepM} metres northwards. */
  private static List<Point> track(int count, double stepM, int index, Point after) {
    List<Point> points = new ArrayList<>();
    double lat = after == null ? 40 : after.lat() + 0.5;
    double distance = after == null ? 0 : after.distance();
    Point previous = null;
    for (int i = 0; i < count; i++) {
      double along = i * stepM;
      double pointLat = lat + along / 111_195;
      double lon = 2 + 0.002 * Math.sin(along / 700);
      if (previous != null) {
        distance += GeoDistance.haversineMeters(previous.lat(), previous.lon(), pointLat, lon);
      }
      previous = new Point(pointLat, lon, 200 + 50 * Math.sin(along / 900), distance, index);
      points.add(previous);
    }
    return points;
  }

  private static double widestGap(List<Point> points) {
    double widest = 0;
    for (int i = 1; i < points.size(); i++) {
      Point a = points.get(i - 1);
      Point b = points.get(i);
      if (a.track() == b.track()) {
        widest = Math.max(widest, GeoDistance.haversineMeters(a.lat(), a.lon(), b.lat(), b.lon()));
      }
    }
    return widest;
  }

  @Test
  void aTrackWithinTheLimits_isUntouched() {
    List<Point> track = track(5_000, 20, 0, null);

    assertEquals(track, CourseSampler.sample(track, CourseSampler.MAX_POINTS));
  }

  @Test
  void longGaps_areFilled() {
    List<Point> track = track(10, 950, 0, null);

    List<Point> sampled = CourseSampler.sample(track, CourseSampler.MAX_POINTS);

    assertTrue(sampled.containsAll(track));
    assertTrue(widestGap(sampled) <= 100.5, "widest gap " + widestGap(sampled));
  }

  @Test
  void tooManyPoints_areReducedWithoutLosingTheShape() {
    List<Point> track = track(60_000, 5, 0, null);

    List<Point> sampled = CourseSampler.sample(track, CourseSampler.MAX_POINTS);

    assertTrue(sampled.size() <= CourseSampler.MAX_POINTS, "points " + sampled.size());
    assertEquals(track.getFirst(), sampled.getFirst());
    assertEquals(track.getLast(), sampled.getLast());
    assertTrue(widestGap(sampled) <= 100.5, "widest gap " + widestGap(sampled));
    for (Point p : sampled) {
      double along = (p.lat() - 40) * 111_195;
      assertEquals(200 + 50 * Math.sin(along / 900), p.ele(), 1, "elevation at " + along);
      double lon = 2 + 0.002 * Math.sin(along / 700);
      assertTrue(GeoDistance.haversineMeters(p.lat(), p.lon(), p.lat(), lon) < 2);
    }
  }

  @Test
  void aVeryLongTrack_keepsTheNumberOfPointsRatherThanTheSpacing() {
    List<Point> track = track(150_000, 20, 0, null);

    List<Point> sampled = CourseSampler.sample(track, CourseSampler.MAX_POINTS);

    assertTrue(sampled.size() <= CourseSampler.MAX_POINTS, "points " + sampled.size());
    assertEquals(track.getLast(), sampled.getLast());
  }

  @Test
  void theGapBetweenTwoTracks_isNotFilled() {
    List<Point> track = track(3, 50, 0, null);
    track.addAll(track(3, 50, 1, track.getLast()));

    assertEquals(track, CourseSampler.sample(track, CourseSampler.MAX_POINTS));
  }
}

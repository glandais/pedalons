package fr.pedalons.service.route.waypoint;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

/**
 * Whether a track is the start of another one (docs/LEDGER_*.md API-334): pure geometry, no
 * Quarkus. The fixtures are given in metres north and east of a point at 47°N.
 */
class TrackAxisTest {

  private static final double M_PER_DEG_LAT = Math.PI / 180 * 6_371_008.8;
  private static final double LAT0 = 47.0;
  private static final double LNG0 = -1.5;

  /** One track through the given {north, east} vertices, in metres. */
  private static List<TrackPoint> track(double[]... vertices) {
    List<TrackPoint> points = new ArrayList<>();
    double dist = 0;
    for (int i = 0; i < vertices.length; i++) {
      double north = vertices[i][0];
      double east = vertices[i][1];
      if (i > 0) {
        dist += Math.hypot(north - vertices[i - 1][0], east - vertices[i - 1][1]);
      }
      points.add(
          new TrackPoint(
              LAT0 + north / M_PER_DEG_LAT,
              LNG0 + east / (M_PER_DEG_LAT * Math.cos(Math.toRadians(LAT0))),
              100,
              dist));
    }
    return points;
  }

  private static double[] at(double north, double east) {
    return new double[] {north, east};
  }

  @SafeVarargs
  private static TrackAxis axis(List<TrackPoint>... tracks) {
    return TrackAxis.ofPointLists(List.of(tracks));
  }

  private static final TrackAxis OUT = axis(track(at(0, 0), at(10_000, 0)));

  @Test
  void outThenBackByTheSameRoad_isAnExtension() {
    assertTrue(OUT.isStartOf(axis(track(at(0, 0), at(10_000, 0), at(0, 0)))));
  }

  @Test
  void sameTrack_isItsOwnStart() {
    assertTrue(OUT.isStartOf(OUT));
  }

  @Test
  void otherVerticesOfTheSameRoad_isAnExtension() {
    TrackAxis before = axis(track(at(0, 0), at(3000, 4), at(7000, -4), at(10_000, 0)));
    TrackAxis after =
        axis(
            track(
                at(2, 3), at(1500, -3), at(5000, 5), at(9000, 0), at(12_000, 0), at(12_000, 900)));

    assertTrue(before.isStartOf(after));
  }

  @Test
  void parallelRoadBeyondTheTolerance_isNot() {
    assertFalse(OUT.isStartOf(axis(track(at(0, 0), at(5000, 20), at(12_000, 0)))));
  }

  @Test
  void detourInTheMiddle_isNot() {
    assertFalse(
        OUT.isStartOf(
            axis(track(at(0, 0), at(4000, 0), at(5000, 800), at(6000, 0), at(15_000, 0)))));
  }

  @Test
  void backAndForthInTheMiddle_isNot() {
    // Every vertex is on the old line, which is not ridden in one go any more
    assertFalse(OUT.isStartOf(axis(track(at(0, 0), at(5000, 0), at(4000, 0), at(15_000, 0)))));
  }

  @Test
  void shortenedTrack_isNot() {
    assertFalse(OUT.isStartOf(axis(track(at(0, 0), at(7000, 0)))));
  }

  @Test
  void reversedTrack_isNot() {
    assertFalse(OUT.isStartOf(axis(track(at(10_000, 0), at(0, 0)))));
  }

  @Test
  void movedStart_isNot() {
    assertFalse(OUT.isStartOf(axis(track(at(-5000, 0), at(10_000, 0)))));
  }

  @Test
  void emptyAxis_isNeverTheStart_norHasOne() {
    TrackAxis empty = TrackAxis.ofPointLists(List.of());

    assertFalse(empty.isStartOf(OUT));
    assertFalse(OUT.isStartOf(empty));
    assertFalse(empty.isStartOf(empty));
  }

  @Test
  void twoTracks_theSecondExtended_isAnExtension() {
    List<TrackPoint> first = track(at(0, 0), at(5000, 0));
    TrackAxis before = axis(first, track(at(8000, 0), at(10_000, 0)));

    assertTrue(before.isStartOf(axis(first, track(at(8000, 0), at(14_000, 0)))));
    assertTrue(
        before.isStartOf(
            axis(first, track(at(8000, 0), at(10_000, 0)), track(at(20_000, 0), at(21_000, 0)))));
  }

  @Test
  void twoTracks_theFirstExtended_isNot() {
    // What follows the first track is further from the start than it was
    List<TrackPoint> second = track(at(8000, 0), at(10_000, 0));

    assertFalse(
        axis(track(at(0, 0), at(5000, 0)), second)
            .isStartOf(axis(track(at(0, 0), at(7000, 0)), second)));
  }

  @Test
  void twoTracks_thenOneLineOverTheGap_isNot() {
    // The distances of the axis do not count the gap: the second part moves by its length
    TrackAxis before = axis(track(at(0, 0), at(5000, 0)), track(at(8000, 0), at(10_000, 0)));

    assertFalse(before.isStartOf(axis(track(at(0, 0), at(15_000, 0)))));
  }
}

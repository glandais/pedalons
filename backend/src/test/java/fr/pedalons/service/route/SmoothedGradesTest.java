package fr.pedalons.service.route;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.ClimbPartData;
import fr.pedalons.domain.route.GpxTrack.TrackPoint;
import fr.pedalons.dto.routes.response.ClimbDto;
import fr.pedalons.dto.routes.response.TrackDto;
import java.util.ArrayList;
import java.util.List;
import java.util.function.DoubleUnaryOperator;
import org.junit.jupiter.api.Test;

/** The maximum gradient of a climb against its own steep stretches (docs/LEDGER_*.md API-304). */
class SmoothedGradesTest {

  private static final double STEP = 50;

  /** A track with a point every 50 m, its grade (%) given by the distance. */
  private static List<TrackPoint> track(double length, DoubleUnaryOperator gradeAt) {
    List<TrackPoint> points = new ArrayList<>();
    double ele = 100;
    for (double d = 0; d <= length; d += STEP) {
      points.add(new TrackPoint(45 + d / 111_000, 5, ele, d));
      ele += gradeAt.applyAsDouble(d + STEP / 2) * STEP / 100;
    }
    return points;
  }

  /** A climb of a single engine part, as long as itself. */
  private static ClimbData climb(double start, double end, double grade) {
    double dist = end - start;
    double gain = dist * grade / 100;
    return new ClimbData(
        start,
        100,
        end,
        100 + gain,
        dist,
        gain,
        gain,
        0,
        grade,
        grade,
        List.of(new ClimbPartData(0, 100, dist, 100 + gain, dist, gain, grade)));
  }

  private static double maxGradient(List<TrackPoint> points, ClimbData climb) {
    ClimbDto dto = TrackDto.of(points, List.of(climb), List.of()).climbs().getFirst();
    return dto.maxGradient().doubleValue();
  }

  @Test
  void aSteepStretchInsideALongPart_isTheMaximum() {
    // 2 km: 5 %, with 500 m at 15 % in the middle. The only part averages 7.5 %
    List<TrackPoint> points =
        track(4000, d -> d < 1000 || d > 3000 ? 0 : d > 1750 && d < 2250 ? 15 : 5);

    assertEquals(15, maxGradient(points, climb(1000, 3000, 7.5)), 0.1);
  }

  @Test
  void aSteeperStretchOutsideTheClimb_doesNotCount() {
    List<TrackPoint> points = track(6000, d -> d > 1000 && d < 3000 ? 5 : d > 4000 ? 18 : 0);

    assertEquals(5, maxGradient(points, climb(1000, 3000, 5)), 0.1);
  }

  @Test
  void aClimbShorterThanTheWindow_keepsItsOwnGrade() {
    // 200 m at 10 % between two flats: over 300 m the grade reads lower than the climb's average
    List<TrackPoint> points = track(2000, d -> d > 1000 && d < 1200 ? 10 : 0);

    assertEquals(10, maxGradient(points, climb(1000, 1200, 10)), 1e-9);
  }

  @Test
  void aClimbWithoutPartsNorPoints_keepsItsAverage() {
    ClimbData bare = new ClimbData(0, 100, 500, 140, 500, 40, 40, 0, 8, 8, List.of());

    assertEquals(8, maxGradient(List.of(), bare), 1e-9);
  }

  @Test
  void pointsAtTheSameDistance_giveNoGrade() {
    SmoothedGrades grades = SmoothedGrades.of(new double[] {10, 10}, new double[] {0, 50});

    assertEquals(3, grades.steepest(0, 20, 3));
  }

  @Test
  void aSpikeBetweenTwoPoints_isSmoothed() {
    // 1 km at 5 %, a point every 10 m, one altitude 3 m off (the clients' own test case)
    double[] distances = new double[101];
    double[] elevations = new double[101];
    for (int i = 0; i <= 100; i++) {
      distances[i] = i * 10;
      elevations[i] = i * 0.5 + (i == 50 ? 3 : 0);
    }

    double max = SmoothedGrades.of(distances, elevations).steepest(0, 1000, 0);

    assertTrue(max >= 5 && max < 6.5, "smoothed, not 35 %: " + max);
  }
}

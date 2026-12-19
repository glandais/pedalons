package fr.pedalons.service.route;

/**
 * The grade of a track read over a few hundred metres rather than between two points, which is what
 * the « Pente » colours and the steep stretches of a climb show.
 *
 * <p>The same algorithm as the clients' {@code smoothedGrades} ({@code
 * frontend/src/lib/routeDifficulty.ts}, {@code mobile/lib/features/routes/domain/route_difficulty.dart}),
 * on the distances and elevations they receive: a climb's maximum gradient must never be below a
 * steep stretch they list beside it (docs/LEDGER_*.md API-304). Change the three together.
 */
public final class SmoothedGrades {

  /** Half the length the grade is read over, in metres. */
  static final double HALF_WINDOW = 150;

  private final double[] distances;

  /** The grade of the segment each point starts, in percent; NaN where unknown. */
  private final double[] grades;

  private SmoothedGrades(double[] distances, double[] grades) {
    this.distances = distances;
    this.grades = grades;
  }

  /**
   * @param distances distance of each point from the track's start, in metres
   * @param elevations elevation of each point, in metres
   */
  public static SmoothedGrades of(double[] distances, double[] elevations) {
    int n = distances.length;
    double[] grades = new double[Math.max(0, n - 1)];
    int a = 0;
    int b = 0;
    for (int i = 0; i < n - 1; i++) {
      double middle = (distances[i] + distances[i + 1]) / 2;
      while (a < i && middle - distances[a + 1] >= HALF_WINDOW) {
        a++;
      }
      b = Math.max(b, i + 1);
      while (b < n - 1 && distances[b] - middle < HALF_WINDOW) {
        b++;
      }
      double run = distances[b] - distances[a];
      double grade = (elevations[b] - elevations[a]) / run * 100;
      grades[i] = run > 0 && Double.isFinite(grade) ? grade : Double.NaN;
    }
    return new SmoothedGrades(distances, grades);
  }

  /**
   * The steepest grade, in percent, of the segments that cover some of {@code [from, to]} (metres),
   * or {@code fallback} when it is steeper or no grade is known there.
   */
  public double steepest(double from, double to, double fallback) {
    double max = fallback;
    for (int i = 0; i < grades.length; i++) {
      boolean inside = Math.min(distances[i + 1], to) > Math.max(distances[i], from);
      if (inside && grades[i] > max) {
        max = grades[i];
      }
    }
    return max;
  }
}

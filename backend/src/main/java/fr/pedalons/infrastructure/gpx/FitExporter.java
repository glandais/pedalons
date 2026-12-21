package fr.pedalons.infrastructure.gpx;

import fr.pedalons.common.exception.BusinessException;
import fr.pedalons.dto.error.ErrorCode;
import io.github.glandais.engine.path.Path;
import io.github.glandais.fit.CourseClockJvm;
import io.github.glandais.fit.FitCourse;
import io.github.glandais.fit.FitCoursePointSpec;
import io.github.glandais.fit.FitEncoder;
import io.github.glandais.fit.FitSport;
import io.github.glandais.fit.FitUnits;
import io.github.glandais.fit.PathToFitJvm;
import java.util.List;

/**
 * The single place where a FIT course is built from vcyclist paths.
 *
 * <p>Two callers need it and neither may diverge from the other: route import writes the FIT next to
 * the two GPX serializations, and the Wahoo upload builds one on the fly because Wahoo's {@code POST
 * /v1/routes} takes a FIT payload and nothing else.
 *
 * <p>{@code startTime} is mandatory (FIT has no relative clock): the first point's own timestamp,
 * but never before {@link FitUnits#MIN_DATE_TIME_MS}. A route carries no time — every stored track is
 * stripped of it (docs/LEDGER_*.md API-44) — so its first point sits at Unix epoch 0, which FIT
 * cannot represent: the unsigned field wraps and the course comes out dated 2106. Nor can it start
 * at the FIT epoch (1989-12-31), as it did until docs/LEDGER_*.md API-181: a FIT {@code date_time}
 * below {@code 0x10000000} is by specification a <em>system</em> time — seconds since the device
 * was switched on — not a date, and the SDK's decoder hands such a record back with no timestamp
 * at all. The course therefore starts at the first instant FIT reads as a date, in 1998. The
 * library rebases each path onto that start itself; rebasing here too would overwrite every
 * timestamp.
 *
 * <p><b>Every record still needs a timestamp of its own</b> (docs/LEDGER_*.md API-181). A course
 * whose records all carry the same instant is valid FIT, and a Garmin Edge draws it as one
 * straight line from the start to the finish: it orders and deduplicates the records by time. A
 * path without a clock is therefore given one, from its distances at the library's course speed (25 km/h, {@link CourseClockJvm}) —
 * what every course planner does. It is a ride nobody made, starting in 1998: nothing of a
 * recording comes back through it.
 */
public final class FitExporter {

  /** Between two tracks of one file, so the second does not start on the first one's last second. */
  private static final long SEGMENT_GAP_MS = 1000;

  private FitExporter() {}

  /**
   * FIT bytes for {@code paths}, under the course name {@code name}.
   *
   * <p>Empty paths are filtered out because the writer rejects them outright.
   *
   * @throws BusinessException {@code GPX_EMPTY} when nothing is left to write, {@code GPX_FAILURE}
   *     when the writer refuses the geometry
   */
  public static byte[] toFitBytes(List<Path> paths, String name) {
    return toFitBytes(paths, name, List.of());
  }

  /**
   * As {@link #toFitBytes(List, String)}, with the course points of the route's waypoints
   * (docs/LEDGER_*.md WEB-100, C3c). The library puts each on the record nearest to its distance;
   * the names must already be cut ({@link WaypointFormats#fitName}). Without a point the bytes are
   * those of the call without them.
   */
  public static byte[] toFitBytes(List<Path> paths, String name, List<CoursePoint> points) {
    List<Path> sources = paths.stream().filter(p -> p.getSize() > 0).toList();
    if (sources.isEmpty()) {
      throw new BusinessException(ErrorCode.GPX_EMPTY);
    }
    List<Path> clocked = sources.stream().map(p -> CourseClockJvm.withCourseClock(p)).toList();
    long startMillis = Math.max((long) clocked.getFirst().time(0), FitUnits.MIN_DATE_TIME_MS);
    try {
      List<FitCoursePointSpec> specs =
          points.stream()
              .map(p ->
                  new FitCoursePointSpec(
                      p.distanceM(), WaypointFormats.fitType(p.type()), p.name()))
              .toList();
      FitCourse course =
          PathToFitJvm.toFitCourse(
              clocked, name, startMillis, specs, FitSport.CYCLING, SEGMENT_GAP_MS);
      return FitEncoder.INSTANCE.encode(course);
    } catch (Exception e) {
      throw new BusinessException(ErrorCode.GPX_FAILURE, e);
    }
  }
}

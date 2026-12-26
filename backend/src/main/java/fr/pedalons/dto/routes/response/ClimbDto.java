package fr.pedalons.dto.routes.response;

import fr.pedalons.domain.route.ClimbData;
import fr.pedalons.domain.route.ClimbPartData;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ClimbCategory;
import fr.pedalons.enums.ClimbKind;
import fr.pedalons.enums.ClimbNameSource;
import fr.pedalons.service.route.ClimbNaming;
import fr.pedalons.service.route.SmoothedGrades;
import java.math.BigDecimal;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * Climb DTO for climb segments.
 */
@Schema(description = "Climb segment information")
@ValidateSchema
public record ClimbDto(
    @Schema(description = "Start distance from route start in meters", required = true)
        Integer startDistance,
    @Schema(description = "End distance from route start in meters", required = true)
        Integer endDistance,
    @Schema(description = "Elevation gain in meters", required = true) Integer elevationGain,
    @Schema(description = "Average gradient percentage", required = true)
        BigDecimal averageGradient,
    @Schema(
            description =
                "Maximum gradient percentage: the steepest grade of the track within the climb,"
                    + " each read over about 300 m (150 m on either side), or the steepest of its"
                    + " parts when that is higher, as on a climb shorter than those 300 m",
            required = true)
        BigDecimal maxGradient,
    @Nullable
        @Schema(
            description =
                "Climb category, from the length in meters times the average gradient in percent:"
                    + " CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from"
                    + " 80000. Null below 8000: the climb is listed without a category.")
        ClimbCategory category,
    @Schema(description = "Gradient segments making up the climb", required = true)
        List<ClimbPartDto> parts,
    @Nullable
        @Schema(
            description =
                "Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT"
                    + " one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or"
                    + " SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as"
                    + " named there, or a pass on the road within a kilometre ahead of the top and"
                    + " at its elevation; otherwise the town or village the climb ends in (within"
                    + " 300 m of the top, at its elevation), as \"Côte de X\" under 300 m of"
                    + " gain and \"Montée de X\" above (© OpenStreetMap contributors, ODbL)."
                    + " Null when none: clients then number the climb (\"Climb N\"). Never a"
                    + " hamlet, a ski resort or a place below or above the top.")
        String name,
    @Nullable
        @Schema(
            description =
                "Where name comes from: WAYPOINT, a point the route's author put near the top;"
                    + " OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null"
                    + " when name is.")
        ClimbNameSource nameSource,
    @Nullable
        @Schema(
            description =
                "The bare place name behind name, as OpenStreetMap gives it (article included:"
                    + " \"Le Moucherotte\"), so that a client words the climb in its own language"
                    + " (\"Climb to Le Moucherotte\"). Set only when the backend built the French"
                    + " prefix of name (\"Côte de X\", \"Montée du X\"); null for a waypoint, a"
                    + " pass or any name used as is, and when name is. name stays as is for older"
                    + " clients.")
        String namePlace,
    @Nullable
        @Schema(
            description =
                "The kind of climb of name: COTE (\"Côte de X\", under 300 m of gain) or MONTEE"
                    + " (\"Montée de X\"). Set exactly when namePlace is.")
        ClimbKind nameKind) {
  private static final SmoothedGrades NO_GRADES = SmoothedGrades.of(new double[0], new double[0]);

  /** A climb with no name, read without its track: its maximum gradient is that of its parts. */
  public static ClimbDto from(ClimbData climb) {
    return from(climb, null, NO_GRADES);
  }

  /**
   * @param name the climb's name and source, from {@code ClimbNaming} (docs/LEDGER_*.md API-10,
   *     API-281, API-282), or {@code null}
   * @param grades the smoothed grades of the climb's track, as the clients compute them: the engine's
   *     parts alone average a steep stretch away (docs/LEDGER_*.md API-304)
   */
  public static ClimbDto from(
      ClimbData climb, ClimbNaming.@Nullable ClimbName name, SmoothedGrades grades) {
    int start = (int) Math.round(climb.startDist());
    int end = (int) Math.round(climb.endDist());
    return new ClimbDto(
        start,
        end,
        (int) Math.round(climb.positiveElevation()),
        BigDecimal.valueOf(climb.grade()),
        BigDecimal.valueOf(grades.steepest(start, end, steepestPart(climb))),
        categorizeClimb(climb),
        climb.parts().stream().map(part -> ClimbPartDto.from(part, climb.startDist())).toList(),
        name == null ? null : name.name(),
        name == null ? null : name.source(),
        name == null ? null : name.place(),
        name == null ? null : name.kind());
  }

  /**
   * The category of a climb, read from its length in meters times its average gradient in percent
   * (docs/LEDGER_*.md API-338). Bounds are inclusive; below 8000 the climb has no category.
   */
  private static @Nullable ClimbCategory categorizeClimb(ClimbData climb) {
    double score = climb.dist() * climb.grade();

    if (score >= 80_000) {
      return ClimbCategory.HC;
    } else if (score >= 64_000) {
      return ClimbCategory.CAT1;
    } else if (score >= 32_000) {
      return ClimbCategory.CAT2;
    } else if (score >= 16_000) {
      return ClimbCategory.CAT3;
    } else if (score >= 8_000) {
      return ClimbCategory.CAT4;
    }
    return null;
  }

  private static double steepestPart(ClimbData climb) {
    if (climb.parts().isEmpty()) {
      return climb.grade();
    }
    return climb.parts().stream().mapToDouble(ClimbPartData::grade).max().orElse(climb.grade());
  }
}

package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.RouteGeneratorType;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "What the catalog pass did, or would do (dry run)")
@ValidateSchema
public record RouteGeneratorCatalogRefreshResponse(
    @Schema(
            description =
                "False when nothing started: the catalog or the generator is off or unconfigured,"
                    + " or a pass is already running",
            required = true)
        boolean started,
    @Nullable @Schema(description = "Identity of the graph the engine serves") String graphId,
    @Schema(
            description =
                "One entry per served team (dry run only: a started pass answers 202 with no"
                    + " entries, it runs in the background)",
            required = true)
        List<RouteGeneratorCatalogRefreshItem> items) {

  /** What the pass does with a team. */
  public enum Outcome {
    PREPARED,
    PLANNED,
    NO_START,
    OVERLAY_REQUIRED,
    CUT
  }

  @Schema(description = "One team of the catalog pass")
  @ValidateSchema
  public record RouteGeneratorCatalogRefreshItem(
      @Schema(description = "ID of the team", required = true) String teamId,
      @Schema(description = "Slug of the team", required = true) String teamSlug,
      @Schema(
              description =
                  "PLANNED in a dry run; NO_START when the team has neither a default start place"
                      + " nor a location",
              required = true)
          Outcome outcome,
      @Schema(description = "The ride types prepared", required = true)
          List<RouteGeneratorType> types,
      @Schema(description = "Cells planned: types x distance bands x 8 bearings", required = true)
          int cells) {}
}

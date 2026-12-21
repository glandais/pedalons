package fr.pedalons.dto.routes.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** The rides and trips that use a route, most recent first. */
@Schema(description = "Rides and trips that use a route")
@ValidateSchema
public record RouteUsagesResponse(
    @Schema(description = "Usages of the route, most recent first", required = true)
        List<RouteUsageDto> usages,
    @Nullable
        @Schema(
            description =
                "How many other rides and trips (each counted once, deleted ones excluded) use the"
                    + " route without being listed in usages because the caller cannot see them."
                    + " Only a number, never a name, a date or a type. Present only for a caller"
                    + " who may delete the route, so that it can warn before deleting; absent for"
                    + " anybody else, so that the existence of a draft or a private ride never"
                    + " leaks (docs/LEDGER_*.md API-250).")
        Integer hiddenCount) {

  /** The usages alone, no count: the answer for a caller who may not delete the route. */
  public RouteUsagesResponse(List<RouteUsageDto> usages) {
    this(usages, null);
  }
}

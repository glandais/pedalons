package fr.pedalons.dto.routes.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The route a route is a variant of, as the caller may see it")
@ValidateSchema
public record RouteLineageDto(
    @Schema(description = "Parent route ID (TSID)", required = true) String id,
    @Schema(description = "Parent route slug", required = true) String slug,
    @Schema(description = "Parent route name", required = true) String name,
    @Schema(
            description =
                "Metres the variant shares with this route, at most the variant's distance",
            required = true)
        Float sharedM) {

  /** The parent {@code parent} of {@code child}, the shared length capped at the child's own. */
  public static RouteLineageDto of(Route parent, Route child) {
    float shared = child.getSharedWithParentM() == null ? 0f : child.getSharedWithParentM();
    Float distance = child.getDistance();
    if (distance != null) {
      shared = Math.min(shared, distance);
    }
    return new RouteLineageDto(
        TsidUtils.toString(parent.getId()), parent.getSlug(), parent.getName(), shared);
  }
}

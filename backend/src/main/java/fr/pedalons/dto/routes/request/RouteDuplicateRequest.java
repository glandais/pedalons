package fr.pedalons.dto.routes.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Visibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * The parameters of a route's duplication (docs/LEDGER_*.md API-179): its name and, optionally,
 * its visibility. Everything else is the source's. Same constraints as {@link RouteRequest#name()};
 * the visibility is checked like the one of any created route ({@code ContentVisibilityRules}).
 *
 * <p>The visibility exists for the ride sheet (docs/LEDGER_*.md WEB-260): a copy made there takes
 * the sheet's visibility, never the {@code PUBLIC} of its source, which would publish it in the
 * team's listing behind the organizer's back.
 */
@Schema(description = "Route duplication request")
@ValidateSchema
public record RouteDuplicateRequest(
    @Schema(description = "Name of the copy", required = true)
        @NotBlank
        @Size(min = 3, max = 200)
        @AcceptableText
        String name,
    @Nullable
        @Schema(
            description =
                "Visibility of the copy, checked like the one of a created route. Omitted: the"
                    + " source's")
        Visibility visibility) {

  /** A copy with the source's visibility. */
  public RouteDuplicateRequest(String name) {
    this(name, null);
  }
}

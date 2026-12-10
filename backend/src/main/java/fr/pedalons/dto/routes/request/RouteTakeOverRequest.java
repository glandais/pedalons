package fr.pedalons.dto.routes.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The variants of a route that a realigned copy of it takes over")
@ValidateSchema
public record RouteTakeOverRequest(
    @Schema(
            description = "Slug of the route the new route is the realigned copy of",
            required = true)
        @NotBlank
        @Size(max = 200)
        String fromRouteSlug,
    @Schema(
            description =
                "Metres of the source route the copy keeps: the shared length of every variant"
                    + " taken over is capped at it.",
            required = true)
        @NotNull
        @DecimalMin("0")
        Float keptM,
    @Schema(description = "Slugs of the variants to take over, at most 50", required = true)
        @NotNull
        @Size(max = 50)
        List<@NotBlank @Size(max = 200) String> variantSlugs) {}

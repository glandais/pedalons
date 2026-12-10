package fr.pedalons.dto.routes.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The route a new route is a variant of, and the length they share")
@ValidateSchema
public record RouteLineageRequest(
    @Schema(description = "Slug of the parent route, in the same team", required = true)
        @NotBlank
        @Size(max = 200)
        String parentSlug,
    @Schema(
            description =
                "Metres the variant shares with its parent, 0 or more. Read back capped at the"
                    + " variant's distance, which is not known when it is written.",
            required = true)
        @NotNull
        @DecimalMin("0")
        Float sharedM) {}

package fr.pedalons.dto.routes.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "Saves a proposal of the generator as a route: the server computes the proposals again")
@ValidateSchema
public record SaveGeneratedRouteRequest(
    @Schema(description = "The exact arguments given to generateRoutes", required = true)
        @NotNull
        @Valid
        RouteGeneratorRequest generation,
    @Schema(
            description = "The fingerprint of the chosen candidate, as the proposal gave it",
            required = true)
        @NotNull
        @Pattern(regexp = "[0-9a-f]{16}")
        String fingerprint,
    @Schema(description = "Route name", required = true)
        @NotBlank
        @Size(min = 3, max = 200)
        @AcceptableText
        String name,
    @Nullable
        @Schema(
            description =
                "Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED"
                    + " otherwise, never PUBLIC")
        Visibility visibility,
    @Nullable
        @Schema(description = "Surface type. Omitted: the generation's type, or the original's")
        SurfaceType surfaceType) {}

package fr.pedalons.dto.router.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** A stretch of a fitted line the engine points at. */
@Schema(
    description =
        "A stretch of a fitted line the engine points at. It carries its own geometry (line)"
            + " because the track beside it is resampled and simplified afterwards: indices into"
            + " the engine's polyline would no longer match its points.")
@ValidateSchema
public record RouteMatchFlag(
    @Schema(required = true) RouteMatchFlagKind kind,
    @Schema(
            description =
                "Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from"
                    + " the engine's polyline",
            required = true)
        String line,
    @Schema(description = "Length of the stretch in the fitted line, in metres", required = true)
        double lengthM,
    @Nullable
        @Schema(
            description =
                "Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided."
                    + " Absent otherwise")
        Double addedM) {}

package fr.pedalons.dto.router.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** One line fitted on the graph: the track the editor loads, and what the engine flags on it. */
@Schema(description = "One fitted line")
@ValidateSchema
public record RouteMatchTrack(
    @Schema(
            description =
                "The fitted line processed with the FAST elevations, as an imported track: shape"
                    + " is the engine's raw geometry, so the editor loads it exactly like a GPX",
            required = true)
        GpxImportTrack track,
    @Schema(
            description = "The stretches the engine flags, in the order of the line",
            required = true)
        List<RouteMatchFlag> flags) {}

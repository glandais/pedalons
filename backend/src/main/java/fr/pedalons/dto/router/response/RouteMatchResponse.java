package fr.pedalons.dto.router.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Lines fitted on the road graph, as the route editor loads them: nothing is stored. */
@Schema(description = "Lines fitted on the road graph")
@ValidateSchema
public record RouteMatchResponse(
    @Schema(description = "One entry per requested line, in the same order", required = true)
        List<RouteMatchTrack> tracks,
    @Schema(
            description =
                "True when the elevations of a track could not all be read from the elevation"
                    + " source",
            required = true)
        boolean elevationFallback) {}

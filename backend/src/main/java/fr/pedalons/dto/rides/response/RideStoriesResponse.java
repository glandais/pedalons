package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "What was written after a ride, per group")
@ValidateSchema
public record RideStoriesResponse(
    @Schema(
            description =
                "The groups that have left and have a text the caller may read, or that the caller"
                    + " may write; in the ride's order. Empty when the team turned the feature off"
                    + " or the ride is not published.",
            required = true)
        List<RideGroupStoryDto> groups) {}

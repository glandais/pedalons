package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "One group's place in what was written after a ride")
@ValidateSchema
public record RideGroupStoryDto(
    @Schema(description = "Group ID (TSID)", required = true) String groupId,
    @Schema(description = "Whether the caller may write this group's text", required = true)
        boolean canEdit,
    @Nullable @Schema(description = "The text; null when nothing is written") RideStoryDto story) {}

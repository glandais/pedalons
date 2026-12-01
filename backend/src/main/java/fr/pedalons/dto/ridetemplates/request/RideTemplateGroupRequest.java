package fr.pedalons.dto.ridetemplates.request;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.Practice;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalTime;
import lombok.Builder;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Ride template group request")
@ValidateSchema
@Builder
public record RideTemplateGroupRequest(
    @Nullable @Schema(description = "Group ID (TSID) - only for updates") String id,
    @Schema(description = "Group name", required = true) @NotBlank @Size(min = 1, max = 200)
        String name,
    @Nullable LocalTime time,
    @Nullable @Schema(description = "Average speed in km/h", examples = "25") Float averageSpeed,
    @Nullable
        @Schema(
            description =
                "Maximum participants. Ignored when the team does not manage group sizes"
                    + " (TeamDetailDto.enableGroupCapacity): the stored value is kept.",
            examples = "15")
        Integer maxParticipants,
    @Nullable
        @Schema(
            description =
                "What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update"
                    + " then clears it.")
        Practice practice) {}

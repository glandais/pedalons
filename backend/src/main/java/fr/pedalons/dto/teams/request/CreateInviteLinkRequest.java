package fr.pedalons.dto.teams.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Create the team's invitation link")
@ValidateSchema
public record CreateInviteLinkRequest(
    @Schema(
            description = "How many days the link stays usable, from now",
            examples = "30",
            required = true)
        @NotNull
        @Min(1)
        @Max(90)
        Integer validityDays) {}

package fr.pedalons.dto.teams.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Ask to join a team")
@ValidateSchema
public record CreateJoinRequestRequest(
    @Nullable
        @Schema(
            description =
                "Optional free text for the team's administrators, up to 280 characters. Erased"
                    + " when the request is answered or withdrawn; a report of the request keeps"
                    + " its own copy")
        @Size(max = 280)
        @AcceptableText
        String message) {}

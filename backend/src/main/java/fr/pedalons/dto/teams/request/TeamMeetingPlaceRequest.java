package fr.pedalons.dto.teams.request;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Meeting place created with the team (docs/LEDGER_*.md API-303)")
@ValidateSchema
public record TeamMeetingPlaceRequest(
    @Schema(
            description = "Place name, e.g. the club house or the town hall car park",
            examples = "Local du club",
            required = true)
        @NotBlank
        @Size(max = 250)
        @AcceptableText
        String name,
    @Schema(description = "Address") @Nullable @Size(max = 250) String address) {}

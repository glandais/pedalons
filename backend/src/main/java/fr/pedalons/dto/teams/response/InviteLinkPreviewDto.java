package fr.pedalons.dto.teams.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * What a team's invitation link shows to whoever opens it, anonymous visitors included, private
 * teams too: nothing beyond the name (docs/LEDGER_*.md API-340).
 */
@Schema(description = "What an invitation link leads to")
@ValidateSchema
public record InviteLinkPreviewDto(
    @Schema(description = "Name of the team", required = true) String teamName,
    @Schema(description = "Set only when the caller is already a member of the team")
        @Nullable String teamSlug) {}

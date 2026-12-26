package fr.pedalons.dto.changes.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * Payload of the {@code message} event of {@code GET /api/me/changes} (docs/LEDGER_*.md MSG-2):
 * which conversation to read again. No text, name or title travels here.
 */
@Schema(description = "A conversation changed, or the person read it on another device")
@ValidateSchema
public record MessageEventDto(
    @Schema(description = "ID (TSID) of the conversation", required = true) String conversationId,
    @Nullable
        @Schema(
            description =
                "Number of the change: ask for sinceRev unless you are already there. Absent when"
                    + " only the person's own reading mark moved")
        Long rev) {}

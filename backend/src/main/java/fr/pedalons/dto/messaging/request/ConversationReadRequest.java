package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.PositiveOrZero;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "How far the caller read a conversation")
@ValidateSchema
public record ConversationReadRequest(
    @Schema(description = "Place (seq) of the last message read; never goes back", required = true)
        @PositiveOrZero
        long seq) {}

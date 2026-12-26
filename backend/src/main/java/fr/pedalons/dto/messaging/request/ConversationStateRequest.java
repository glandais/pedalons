package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Closes a conversation to new messages, or opens it again")
@ValidateSchema
public record ConversationStateRequest(
    @Schema(description = "Whether it takes messages", required = true) boolean open) {}

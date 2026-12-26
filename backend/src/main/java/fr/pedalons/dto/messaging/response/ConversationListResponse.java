package fr.pedalons.dto.messaging.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "The conversations of the caller, most recent first")
@ValidateSchema
public record ConversationListResponse(
    @Schema(
            description = "Whether any team of the caller has messaging: without, show no entry",
            required = true)
        boolean available,
    @Schema(description = "Unread messages of the followed conversations", required = true)
        long unread,
    @Schema(description = "Whether another conversation has unread messages", required = true)
        boolean otherUnread,
    @Schema(description = "The conversations", required = true) List<ConversationDto> items) {}

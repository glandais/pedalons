package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ConversationNotifyLevel;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "What the caller wants pushed of a conversation; replaces both fields")
@ValidateSchema
public record ConversationNotificationsRequest(
    @Nullable
        @Schema(
            description =
                "ALL, MENTIONS (answers to one's own messages) or NONE; null for the default")
        ConversationNotifyLevel level,
    @Nullable @Schema(description = "Pause every push until then; null for no pause")
        Instant mutedUntil) {}

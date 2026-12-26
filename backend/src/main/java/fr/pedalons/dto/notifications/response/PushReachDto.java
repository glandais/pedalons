package fr.pedalons.dto.notifications.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** How many people a push can reach, never who (docs/LEDGER_*.md NOTIF-34). */
@Schema(description = "How many people a push notification can reach. Since 23.7.0")
@ValidateSchema
public record PushReachDto(
    @Schema(description = "False when the server cannot send push notifications", required = true)
        boolean available,
    @Schema(description = "How many people the count is about", required = true) int total,
    @Schema(
            description =
                "Null when the number could point at someone, or when push is not available. Never"
                    + " who.")
        @Nullable Integer reachable) {}

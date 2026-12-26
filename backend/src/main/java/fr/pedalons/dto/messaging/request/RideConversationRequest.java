package fr.pedalons.dto.messaging.request;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Which conversation of a ride to open")
@ValidateSchema
public record RideConversationRequest(
    @Nullable @Schema(description = "ID (TSID) of a group, for its channel; null for the ride")
        String groupId) {}

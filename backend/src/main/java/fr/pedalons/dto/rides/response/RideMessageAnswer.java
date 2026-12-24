package fr.pedalons.dto.rides.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "A message was sent")
@ValidateSchema
public record RideMessageAnswer(
    @Schema(description = "How many people it was written to, the sender left out", required = true)
        int recipientCount) {}

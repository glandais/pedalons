package fr.pedalons.dto.beta;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Where the current user stands with the Android app's closed test")
@ValidateSchema
public record AndroidBetaDto(
    @Schema(description = "Whether they asked to join it", required = true) boolean signedUp) {}

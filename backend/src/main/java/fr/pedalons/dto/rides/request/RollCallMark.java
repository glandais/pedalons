package fr.pedalons.dto.rides.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "One person's tick")
@ValidateSchema
public record RollCallMark(
    @Schema(description = "User ID (TSID)", required = true) @NotBlank String userId,
    @Schema(description = "Whether the person is there", required = true) boolean present) {}

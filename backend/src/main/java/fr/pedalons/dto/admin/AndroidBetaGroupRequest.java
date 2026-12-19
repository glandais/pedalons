package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotNull;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Whether the member is in the testers' Google group")
@ValidateSchema
public record AndroidBetaGroupRequest(@NotNull @Schema(required = true) Boolean added) {}

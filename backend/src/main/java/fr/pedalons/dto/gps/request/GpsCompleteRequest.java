package fr.pedalons.dto.gps.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Completes a GPS service connection started by the mobile app")
@ValidateSchema
public record GpsCompleteRequest(
    @NotBlank
        @Size(max = 4000)
        @Schema(
            description = "Authorization code the OAuth callback handed to the app",
            required = true)
        String code,
    @NotBlank
        @Size(max = 100)
        @Schema(description = "OAuth state the callback handed to the app", required = true)
        String state) {}

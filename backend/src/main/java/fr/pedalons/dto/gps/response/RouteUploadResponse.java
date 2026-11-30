package fr.pedalons.dto.gps.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(
    description =
        "Result of uploading a route to a GPS service. A route's upload answers success only: its"
            + " failures are errors (GPS_RECONNECT_REQUIRED, GPS_RATE_LIMITED, GPS_UPLOAD_FAILED);"
            + " a GPX preview's still answers success false with a message")
@ValidateSchema
public record RouteUploadResponse(
    @Schema(description = "Whether the upload was successful", required = true) boolean success,
    @Nullable @Schema(description = "Error message if upload failed") String message,
    @Nullable @Schema(description = "External route ID on the GPS service")
        String externalRouteId) {}

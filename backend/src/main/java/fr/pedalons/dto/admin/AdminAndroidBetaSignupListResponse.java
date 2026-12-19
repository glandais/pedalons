package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Paginated Android beta sign-up list response")
@ValidateSchema
public record AdminAndroidBetaSignupListResponse(
    @Schema(description = "Sign-ups, newest first", required = true)
        List<AdminAndroidBetaSignupDto> items,
    @Schema(description = "Total number of sign-ups", required = true) long total,
    @Schema(description = "Current page number", required = true) int page,
    @Schema(description = "Page size", required = true) int size) {}

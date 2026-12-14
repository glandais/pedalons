package fr.pedalons.dto.auth.response;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Where to continue after an activation or a reset started on a team site (API-269). */
@Schema(description = "Where to continue on a team site after an activation or a password reset")
@ValidateSchema
public record CentralContinuationDto(
    @Schema(description = "The team site's name", required = true) String siteName,
    @Schema(description = "Open it to sign the team site in", required = true) String url) {}

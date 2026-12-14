package fr.pedalons.dto.auth.central;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** What the main site's sign-in screen shows for a team site's request (docs/LEDGER_*.md API-269). */
@Schema(description = "What the main site's sign-in screen shows for a team site's request")
@ValidateSchema
public record CentralSignInRequestDto(
    @Schema(description = "The team site's name, as the platform registered it", required = true)
        String siteName,
    @Schema(description = "The team site's host, where the browser goes back", required = true)
        String siteHost,
    @Schema(
            description = "Where « Annuler » sends the browser: the team site, signed out",
            required = true)
        String cancelUri) {}

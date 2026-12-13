package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.OAuthRedirectKind;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * What the consent screens show, read from a validated authorization request (docs/LEDGER_*.md
 * API-201). Never the owner of the application (docs/LEDGER_*.md API-144).
 */
@Schema(description = "What the consent screen shows, read from a validated authorization request")
@ValidateSchema
public record OAuthAuthorizationRequestDto(
    @Schema(description = "The application's public client_id", required = true) String clientId,
    @Schema(
            description = "The name its owner registered — not verified by the platform",
            required = true)
        String applicationName,
    @Schema(
            description = "The redirect_uri as sent, found among the registered ones",
            required = true)
        String redirectUri,
    @Schema(description = "The kind of the registered address it matched", required = true)
        OAuthRedirectKind redirectKind,
    @Schema(
            description = "Scopes the server knows among those asked (openid, profile, email)",
            required = true)
        List<String> scopes,
    @Schema(
            description =
                "Where « Refuser » sends the browser: redirect_uri with error=access_denied, state"
                    + " and iss (RFC 9207)",
            required = true)
        String denyRedirectUri) {}

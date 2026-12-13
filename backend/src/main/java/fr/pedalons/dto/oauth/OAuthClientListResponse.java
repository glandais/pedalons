package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** The current user's applications and the limits that apply (docs/LEDGER_*.md API-201). */
@Schema(description = "The current user's applications and the limits that apply")
@ValidateSchema
public record OAuthClientListResponse(
    @Schema(description = "Newest first", required = true) List<OAuthClientDto> items,
    @Schema(description = "Applications one account may declare", required = true) int maxClients,
    @Schema(description = "Return addresses one application may declare", required = true)
        int maxRedirectUris,
    @Schema(
            description =
                "The OpenID Connect discovery document of this domain's authorization server",
            required = true)
        String discoveryUrl) {}

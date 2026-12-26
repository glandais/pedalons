package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Proof of when an authorization request asking for a new sign-in was seen")
@ValidateSchema
public record OAuthReauthenticationResponse(
    @Schema(
            description =
                "Opaque value to send back once signed in again, as reauthentication of GET and"
                    + " POST /api/oauth/authorize",
            required = true)
        String ticket,
    @Schema(description = "Seconds the ticket is good for", required = true) long expiresIn) {}

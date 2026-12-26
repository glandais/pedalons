package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * The parameters of an authorization request that asks for a new sign-in, as the application put
 * them on {@code /oauth/authorize} (docs/LEDGER_*.md API-275). The ticket is bound to them: the
 * reading and the approval must send the same values.
 */
@Schema(description = "The authorization request a re-authentication ticket is taken for")
@ValidateSchema
public record OAuthReauthenticationRequest(
    @Schema(description = "client_id of the request", required = true) @NotBlank @Size(max = 255)
        String clientId,
    @Schema(description = "redirect_uri of the request", required = true)
        @NotBlank
        @Size(max = 2000)
        String redirectUri,
    @Schema(description = "code_challenge of the request", required = true)
        @NotBlank
        @Pattern(regexp = "^[A-Za-z0-9_-]{43}$")
        String codeChallenge,
    @Schema(description = "state of the request, absent when it has none")
        @Nullable
        @Size(max = 500)
        String state,
    @Schema(description = "scope of the request, absent when it has none")
        @Nullable
        @Size(max = 500)
        String scope,
    @Schema(description = "nonce of the request, absent when it has none")
        @Nullable
        @Size(max = 500)
        String nonce,
    @Schema(description = "resource of the request, absent when it has none")
        @Nullable
        @Size(max = 300)
        String resource) {}

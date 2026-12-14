package fr.pedalons.dto.auth.central;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** The member confirms signing a team site in (docs/LEDGER_*.md API-269). */
@Schema(description = "The member confirms signing a team site in")
@ValidateSchema
public record CentralSignInAuthorizeRequest(
    @Schema(description = "alias:<id>, from the request", required = true) @NotBlank @Size(max = 40)
        String clientId,
    @Schema(required = true) @NotBlank @Size(max = 100) String state,
    @Schema(required = true) @NotBlank @Size(max = 100) String codeChallenge,
    @Schema(description = "S256", required = true) @NotBlank @Size(max = 10)
        String codeChallengeMethod) {}

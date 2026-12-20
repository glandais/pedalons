package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** In the body and not in the path: a client_id that is a URL does not fit in one (API-306). */
@Schema(description = "The application in no table whose accesses are cut, in one domain")
@ValidateSchema
public record AdminUnregisteredOAuthClientRevokeRequest(
    @Schema(description = "Domain ID (TSID)", required = true) @NotBlank String domainId,
    @Schema(description = "The client_id, which holds a colon", required = true)
        @NotBlank
        @Size(max = 300)
        String clientId) {}

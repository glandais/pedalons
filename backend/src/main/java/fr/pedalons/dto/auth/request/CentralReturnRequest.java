package fr.pedalons.dto.auth.request;

import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** Where an e-mailed link brings back to (docs/LEDGER_*.md API-269). */
@Schema(description = "A team site to go back to once the e-mailed link is followed")
@ValidateSchema
public record CentralReturnRequest(
    @Schema(description = "alias:<id>, the client_id of the sign-in request", required = true)
        @NotBlank
        @Size(max = 40)
        String clientId,
    @Schema(description = "A path on that site") @Nullable @Size(max = 1000) String next) {}

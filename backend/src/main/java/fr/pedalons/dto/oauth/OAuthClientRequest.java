package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** An application to declare, or its new name and return addresses (docs/LEDGER_*.md API-201). */
@Schema(description = "An application to declare, or its new name and return addresses")
@ValidateSchema
public record OAuthClientRequest(
    @Schema(description = "Shown on the consent screen; 60 characters at most", required = true)
        @NotBlank
        @Size(max = 60)
        @AcceptableText
        String name,
    @Schema(
            description =
                "Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1]"
                    + " (any port at authorization), or a private scheme named after a reversed"
                    + " domain. Compared exactly at authorization.",
            required = true)
        @NotNull
        @Size(min = 1, max = 5)
        List<@NotBlank @Size(max = 2000) String> redirectUris) {}

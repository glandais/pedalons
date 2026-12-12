package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** The keys that verify the tokens of the backend (RFC 7517 §5). */
@Schema(description = "JSON Web Key Set: the public keys that verify the tokens")
@ValidateSchema
public record JsonWebKeySetDto(
    @Schema(
            description = "The public keys: the current one, then those still accepted",
            required = true)
        List<JsonWebKeyDto> keys) {}

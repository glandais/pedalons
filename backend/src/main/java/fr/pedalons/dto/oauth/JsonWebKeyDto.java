package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** A public RSA signing key, as RFC 7517 writes it. Never carries a private parameter. */
@Schema(description = "A public signing key (RFC 7517)")
@ValidateSchema
public record JsonWebKeyDto(
    @Schema(description = "Key type, always RSA", required = true) String kty,
    @Schema(description = "Use, always sig", required = true) String use,
    @Schema(description = "Algorithm, always RS256", required = true) String alg,
    @Schema(
            description = "Key id: the RFC 7638 thumbprint, the kid of the tokens it signed",
            required = true)
        String kid,
    @Schema(description = "RSA modulus, base64url", required = true) String n,
    @Schema(description = "RSA public exponent, base64url", required = true) String e) {}

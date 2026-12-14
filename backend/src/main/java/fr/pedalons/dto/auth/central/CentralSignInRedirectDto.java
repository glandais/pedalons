package fr.pedalons.dto.auth.central;

import fr.pedalons.dto.validation.ValidateSchema;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** Where to send the browser once the member confirmed (docs/LEDGER_*.md API-269). */
@Schema(description = "Where to send the browser: the team site's callback, with a code")
@ValidateSchema
public record CentralSignInRedirectDto(@Schema(required = true) String redirectUri) {}

package fr.pedalons.dto.oauth;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.OAuthClientKind;
import fr.pedalons.enums.OAuthScope;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/**
 * An application the current member authorized (docs/LEDGER_*.md API-270). Never its owner
 * (docs/LEDGER_*.md API-144), never a session id.
 */
@Schema(description = "An application the current user authorized, and what they gave it")
@ValidateSchema
public record AuthorizedApplicationDto(
    @Schema(description = "Public client_id of the application", required = true) String clientId,
    @Schema(
            description =
                "The name its owner registered, not verified by the platform; the client_id for an"
                    + " application deleted and not swept yet",
            required = true)
        String applicationName,
    @Schema(
            description =
                "What the user accepted, in the canonical order; without a remembered consent, the"
                    + " union of what its live accesses hold",
            required = true)
        List<OAuthScope> scopes,
    @Schema(
            description =
                "Whether a consent is remembered: false for an access opened before the scopes"
                    + " existed or by an app 1.0.0 to 1.3.5, which will ask again",
            required = true)
        boolean remembered,
    @Schema(
            description = "The first consent, else the oldest live access of the application",
            required = true)
        Instant authorizedAt,
    @Nullable @Schema(description = "The most recent use of the consent or of a live access")
        Instant lastUsedAt,
    @Schema(description = "Live accesses of this application for this user", required = true)
        int activeSessions,
    @Schema(
            description =
                "REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local"
                    + " MCP package; METADATA_DOCUMENT: described by the document its client_id"
                    + " points to, not vetted",
            required = true)
        OAuthClientKind clientKind,
    @Nullable
        @Schema(
            description =
                "METADATA_DOCUMENT only: the host serving the document describing the application")
        String clientHost) {}

package fr.pedalons.dto.admin;

import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.OAuthClientKind;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * An OAuth application that is in no table, as the platform admin sees it (docs/LEDGER_*.md
 * API-307): it has no owner, so there is none to show.
 */
@Schema(description = "Admin view of an OAuth application in no table, per domain: no owner")
@ValidateSchema
public record AdminUnregisteredOAuthClientDto(
    @Schema(description = "Public client_id", required = true) String clientId,
    @Schema(required = true) String name,
    @Schema(required = true) OAuthClientKind clientKind,
    @org.jspecify.annotations.Nullable
        @Schema(description = "METADATA_DOCUMENT only: the host serving its document")
        String clientHost,
    @Schema(description = "Domain ID (TSID)", required = true) String domainId,
    @Schema(description = "Domain hostname", required = true) String domainName,
    @Schema(description = "Members holding a live access through it", required = true)
        long authorizedMembers,
    @Schema(required = true) Instant lastUsedAt) {}

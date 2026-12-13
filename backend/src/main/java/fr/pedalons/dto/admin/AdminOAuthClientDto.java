package fr.pedalons.dto.admin;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** An OAuth application as the platform admin sees it, owner included (docs/LEDGER_*.md API-201). */
@Schema(description = "Admin view of a declared OAuth application, with its owner")
@ValidateSchema
public record AdminOAuthClientDto(
    @Schema(description = "Application ID (TSID)", required = true) String id,
    @Schema(description = "Public client_id", required = true) String clientId,
    @Schema(required = true) String name,
    @Schema(required = true) List<String> redirectUris,
    @Schema(description = "Domain ID (TSID)", required = true) String domainId,
    @Schema(description = "Domain hostname", required = true) String domainName,
    @Schema(description = "Owner ID (TSID)", required = true) String ownerId,
    @Schema(required = true) String ownerDisplayName,
    @Schema(required = true) String ownerEmail,
    @Schema(required = true) Instant createdAt,
    @Schema(required = true) Instant updatedAt,
    @Schema(description = "Members holding a live access through it", required = true)
        long authorizedMembers) {

  public static AdminOAuthClientDto from(OAuthClient c, long authorizedMembers) {
    return new AdminOAuthClientDto(
        TsidUtils.toString(c.getId()),
        c.getClientId(),
        c.getName(),
        List.copyOf(c.getRedirectUris()),
        TsidUtils.toString(c.getDomain().getId()),
        c.getDomain().getDomain(),
        TsidUtils.toString(c.getUser().getId()),
        c.getUser().getDisplayName(),
        c.getUser().getEmail(),
        c.getCreatedAt(),
        c.getUpdatedAt(),
        authorizedMembers);
  }
}

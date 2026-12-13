package fr.pedalons.dto.oauth;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.auth.OAuthClient;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/** An application the current user declared (docs/LEDGER_*.md API-201). */
@Schema(description = "An application the current user declared")
@ValidateSchema
public record OAuthClientDto(
    @Schema(description = "Application ID (TSID), for PUT and DELETE", required = true) String id,
    @Schema(description = "Public client_id, generated", required = true) String clientId,
    @Schema(required = true) String name,
    @Schema(description = "As stored: normalized", required = true) List<String> redirectUris,
    @Schema(required = true) Instant createdAt,
    @Schema(required = true) Instant updatedAt,
    @Schema(
            description = "Members holding a live access through it — a count, never who",
            required = true)
        long authorizedMembers) {

  public static OAuthClientDto from(OAuthClient client, long authorizedMembers) {
    return new OAuthClientDto(
        TsidUtils.toString(client.getId()),
        client.getClientId(),
        client.getName(),
        List.copyOf(client.getRedirectUris()),
        client.getCreatedAt(),
        client.getUpdatedAt(),
        authorizedMembers);
  }
}

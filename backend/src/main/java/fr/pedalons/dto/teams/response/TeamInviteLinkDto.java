package fr.pedalons.dto.teams.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** The team's invitation link as those who manage it see it. */
@Schema(description = "The team's invitation link")
@ValidateSchema
public record TeamInviteLinkDto(
    @Schema(description = "Whether the team has a usable link", required = true) boolean active,
    @Schema(
            description = "The link to share. Whoever holds it can join the team",
            examples = "https://www.pedalons.fr/join?token=…")
        @Nullable String url,
    @Schema(description = "When the link stops working") @Nullable Instant expiresAt) {

  public static TeamInviteLinkDto none() {
    return new TeamInviteLinkDto(false, null, null);
  }
}

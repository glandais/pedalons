package fr.pedalons.dto.teams.response;

import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.JoinRequestStatus;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** A request as the person who made it sees it: no name, not even of who decided. */
@Schema(description = "Where the caller's request to join a team stands")
@ValidateSchema
public record JoinRequestDto(
    @Schema(description = "PENDING or DECLINED", required = true) JoinRequestStatus status,
    @Schema(description = "When the request was sent", required = true) Instant createdAt,
    @Nullable @Schema(description = "When the person may ask again, for DECLINED only")
        Instant retryAt) {

  public static JoinRequestDto from(TeamJoinRequest request, int retryDays) {
    Instant closedAt = request.getClosedAt();
    Instant retryAt =
        request.getStatus() == JoinRequestStatus.DECLINED && closedAt != null
            ? closedAt.plus(retryDays, ChronoUnit.DAYS)
            : null;
    return new JoinRequestDto(request.getStatus(), request.getCreatedAt(), retryAt);
  }
}

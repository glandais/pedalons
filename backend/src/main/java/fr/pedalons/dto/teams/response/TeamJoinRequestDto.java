package fr.pedalons.dto.teams.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.team.TeamJoinRequest;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import java.time.Instant;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

/** A pending request as the team's administrators see it. */
@Schema(description = "A pending request to join a team")
@ValidateSchema
public record TeamJoinRequestDto(
    @Schema(description = "Request ID (TSID)", required = true) String id,
    @Schema(description = "Who is asking", required = true) PublicUserDto user,
    @Nullable @Schema(description = "What they wrote, as plain text") String message,
    @Schema(description = "When the request was sent", required = true) Instant createdAt) {

  public static TeamJoinRequestDto from(TeamJoinRequest request) {
    return new TeamJoinRequestDto(
        TsidUtils.toString(request.getId()),
        PublicUserDto.from(request.getUser()),
        request.getMessage(),
        request.getCreatedAt());
  }
}

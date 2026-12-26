package fr.pedalons.dto.teams.response;

import fr.pedalons.dto.validation.ValidateSchema;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

@Schema(description = "Paginated list of a team's pending join requests, oldest first")
@ValidateSchema
public record JoinRequestListResponse(
    @Schema(description = "Pending requests", required = true) List<TeamJoinRequestDto> requests,
    @Schema(description = "Total number of pending requests", required = true) long total,
    @Schema(description = "Current page (0-indexed)", required = true) int page,
    @Schema(description = "Page size", required = true) int size) {}

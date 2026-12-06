package fr.pedalons.dto.error;

import java.util.List;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import org.eclipse.microprofile.openapi.annotations.media.Schema;

/**
 * Why a route cannot be permanently deleted: rides, trips or trip stages still point at it, deleted
 * ones included. The counts are always filled; the names only for a caller who may read the content
 * of the trash (team admin or platform admin).
 */
@RequiredArgsConstructor
@Getter
public class RouteInUseDetails implements ErrorDetails {
  @Schema(description = "Type", required = true)
  final ErrorCode type = ErrorCode.ROUTE_IN_USE;

  @Schema(
      description = "Distinct rides with at least one group on the route, deleted or not",
      required = true)
  final int rides;

  @Schema(description = "Trips whose own route is this one, deleted or not", required = true)
  final int trips;

  @Schema(description = "Trip stages on the route, deleted or not", required = true)
  final int stages;

  @Schema(
      description =
          "Where the route is used, most recent first, at most 50. Empty when the caller may not"
              + " read the trash of the team: only the counts are then given.",
      required = true)
  final List<RouteInUseUsageDto> usages;

  @Schema(description = "More usages exist than the list holds", required = true)
  final boolean truncated;
}

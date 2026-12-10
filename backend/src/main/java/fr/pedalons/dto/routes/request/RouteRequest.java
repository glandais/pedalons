package fr.pedalons.dto.routes.request;

import fr.pedalons.common.GeoPoint;
import fr.pedalons.common.planner.PlannerState;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.common.request.WithVisibility;
import fr.pedalons.dto.validation.AcceptableText;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.service.route.GpxLimits;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.jspecify.annotations.Nullable;

@Schema(description = "Route update request")
@ValidateSchema
public record RouteRequest(
    @Schema(description = "Route name", required = true)
        @NotBlank
        @Size(min = 3, max = 200)
        @AcceptableText
        String name,
    @Schema(description = "Media", required = true) @Valid MediaDto media,
    @Schema(description = "Surface type", required = true) SurfaceType surfaceType,
    @Schema(description = "Whether the route is publicly visible", required = true)
        Visibility visibility,
    @Nullable
        @Schema(description = "Points from frontend routing")
        @Size(max = GpxLimits.MAX_PLANNER_POINTS)
        List<@Valid GeoPoint> points,
    @Nullable
        @Schema(
            description =
                "IDs (TSID) of the team's ROUTE tags the route carries, replacing the whole set —"
                    + " at most 10, each a tag of this team and of kind ROUTE, else 400"
                    + " (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none"
                    + " on a creation, left as they are on an update.")
        List<String> tagIds,
    @Nullable
        @Schema(
            description =
                "Editing state of the planner; the server derives the track from it. Not with"
                    + " points (400 PLANNER_STATE_INVALID); a gpxFile wins over it")
        @Valid
        PlannerState plannerState,
    @Nullable
        @Schema(
            description =
                "The complete list of the route's waypoints, replacing them. Omitted: they stay as"
                    + " they are (placed again on the new track when the track changes, and a new"
                    + " GPX file replaces the imported ones and keeps the author's). When present"
                    + " it wins over the waypoints of a GPX file sent with it")
        @Size(max = GpxLimits.MAX_WAYPOINTS)
        List<@Valid WaypointRequest> waypoints,
    @Nullable
        @Schema(
            description =
                "Ne pas utiliser pour générer des parcours: the route's roads do not feed the"
                    + " team's route generator unless another route rides them. Omitted: false on"
                    + " a creation, left as it is on an update (clients older than 14.14.0 do not"
                    + " send it)")
        Boolean excludedFromGenerator,
    @Nullable
        @Schema(
            description =
                "The route this one is a variant of, and the metres they share. Creation only:"
                    + " ignored on an update. The parent must be a route of the same team that the"
                    + " caller may read and that is not deleted, else 400 ROUTE_LINEAGE_INVALID."
                    + " sharedM is read back capped at the route's distance (RouteDto.derivedFrom)."
                    + " Omitted: the route is a variant of none.")
        @Valid
        RouteLineageRequest lineage,
    @Nullable
        @Schema(
            description =
                "The new route is the realigned copy of takeOverVariants.fromRouteSlug: each listed"
                    + " route of the same team that is a variant of it and is not deleted becomes a"
                    + " variant of the new route, its shared length capped at keptM. Others are"
                    + " skipped, without error. Creation only: ignored on an update.")
        @Valid
        RouteTakeOverRequest takeOverVariants)
    implements WithVisibility {

  /** Without lineage: the shape this record had before API-246. */
  public RouteRequest(
      String name,
      MediaDto media,
      SurfaceType surfaceType,
      Visibility visibility,
      @Nullable List<GeoPoint> points,
      @Nullable List<String> tagIds,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints,
      @Nullable Boolean excludedFromGenerator) {
    this(
        name,
        media,
        surfaceType,
        visibility,
        points,
        tagIds,
        plannerState,
        waypoints,
        excludedFromGenerator,
        null,
        null);
  }

  /** Without the generator box: the shape this record had before API-198 (lot 3). */
  public RouteRequest(
      String name,
      MediaDto media,
      SurfaceType surfaceType,
      Visibility visibility,
      @Nullable List<GeoPoint> points,
      @Nullable List<String> tagIds,
      @Nullable PlannerState plannerState,
      @Nullable List<WaypointRequest> waypoints) {
    this(name, media, surfaceType, visibility, points, tagIds, plannerState, waypoints, null);
  }

  /** Without waypoints: the shape this record had before WEB-100 (C3c). */
  public RouteRequest(
      String name,
      MediaDto media,
      SurfaceType surfaceType,
      Visibility visibility,
      @Nullable List<GeoPoint> points,
      @Nullable List<String> tagIds,
      @Nullable PlannerState plannerState) {
    this(name, media, surfaceType, visibility, points, tagIds, plannerState, null, null);
  }

  /** Without tags: the shape this record had before API-59 — leaves the tags as they are. */
  public RouteRequest(
      String name,
      MediaDto media,
      SurfaceType surfaceType,
      Visibility visibility,
      @Nullable List<GeoPoint> points) {
    this(name, media, surfaceType, visibility, points, null, null);
  }

  /** Without a planner state: the shape this record had before WEB-100 (C4a). */
  public RouteRequest(
      String name,
      MediaDto media,
      SurfaceType surfaceType,
      Visibility visibility,
      @Nullable List<GeoPoint> points,
      @Nullable List<String> tagIds) {
    this(name, media, surfaceType, visibility, points, tagIds, null);
  }
}

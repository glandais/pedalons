package fr.pedalons.dto.routes.response;

import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.route.GpxWaypoint;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.comments.response.CommentCounts;
import fr.pedalons.dto.common.ContentPermissionsDto;
import fr.pedalons.dto.common.GeoJsonPoint;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.gps.response.RouteGpsSyncStatusDto;
import fr.pedalons.dto.gps.response.RouteGpsSyncStatuses;
import fr.pedalons.dto.publications.response.TeamPublicationDto;
import fr.pedalons.dto.tags.response.ContentTags;
import fr.pedalons.dto.tags.response.TagDto;
import fr.pedalons.dto.users.response.PublicUserDto;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WaypointType;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.common.ContentPermissions;
import fr.pedalons.service.route.ClimbNaming.NamedPoint;
import fr.pedalons.service.surface.RouteSurfaces;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

/**
 * Route DTO for detail view with full information.
 */
@Schema(description = "Detailed route information")
@ValidateSchema
public record RouteDetailDto(
    @Schema(description = "Route ID (TSID)", required = true) String id,
    @Schema(description = "Route slug", required = true) String slug,
    @Schema(description = "Team", required = true) TeamPublicationDto team,
    @Schema(description = "Route name", required = true) String name,
    @Schema(description = "Media", required = true) MediaDto media,
    @Schema(description = "Distance in meters", required = true) Float distance,
    @Schema(description = "Total elevation gain in meters", required = true) Float elevationGain,
    @Schema(description = "Total elevation loss in meters", required = true) Float elevationLoss,
    @Schema(
            description =
                "Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is"
                    + " stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the"
                    + " precise profile. FAST: the fast profile is kept, the HD recomputation"
                    + " failed.",
            required = true)
        ElevationState elevationState,
    @Schema(description = "Surface type", required = true) SurfaceType surfaceType,
    @Schema(description = "Whether the route is public", required = true) Visibility visibility,
    @Schema(implementation = GeoJsonPoint.class) Point<G2D> start,
    @Schema(implementation = GeoJsonPoint.class) Point<G2D> end,
    @Nullable
        @Schema(
            description =
                "Creator user. Absent when the caller is not a member of the team: member names"
                    + " are never sent to anyone else.")
        PublicUserDto createdBy,
    @Schema(description = "Creation timestamp", required = true) Instant createdAt,
    @Schema(description = "Last update timestamp", required = true) Instant updatedAt,
    @Schema(
            description =
                "Tracks, with the stored geometry untouched — every coordinate carries longitude,"
                    + " latitude, elevation and cumulative distance in meters. Empty when the bulk"
                    + " endpoint was called with 'geometry=false'.",
            required = true)
        List<TrackDto> tracks,
    @Schema(description = "Waypoints", required = true) List<WaypointDto> waypoints,
    @Schema(description = "Whether the route is soft-deleted", required = true) boolean deleted,
    @Nullable
        @Schema(
            description =
                "Number of comments, replies included. Absent when the caller may not read the"
                    + " comments of this route — comments are members-only, so an outsider is told"
                    + " nothing, not even zero.")
        Integer commentCount,
    @Schema(
            description =
                "The team's ROUTE tags the route carries, sorted by label. Empty when it carries"
                    + " none.",
            required = true)
        List<TagDto> tags,
    @Nullable
        @Schema(
            description =
                "Where this route stands at each of the caller's GPS services whose automatic sync"
                    + " is on and which hold it (sent for one of their rides or trip stages, or"
                    + " uploaded by hand), sorted by service. Only ever about the caller's own"
                    + " connections. Absent when there is none — anonymous caller, no such"
                    + " service, or a response that does not report it.")
        List<RouteGpsSyncStatusDto> gpsSyncStatuses,
    @Schema(
            description =
                "What the caller may do with the route: edit, delete, comment, and the"
                    + " visibilities it may be saved with (allowedVisibilities, on this detail"
                    + " only).",
            required = true)
        ContentPermissionsDto permissions,
    @Schema(
            description =
                "Ne pas utiliser pour générer des parcours: the route's roads do not feed the"
                    + " team's route generator unless another route rides them. Always sent;"
                    + " absent means false for a client reading an older payload.")
        boolean excludedFromGenerator,
    @Nullable
        @Schema(
            description =
                "The route this one was made as a variant of in the ride sheet, with their shared"
                    + " length. Absent when there is none, when it is deleted, when the caller may"
                    + " not read it, and in responses that do not report it (a trip stage's"
                    + " route).")
        RouteLineageDto derivedFrom,
    @Nullable
        @Schema(
            description =
                "ID (TSID) of the ride this route was made for in the ride sheet"
                    + " (RideRequest.createdRouteSlugs). Kept when the route is later used"
                    + " elsewhere or removed from that ride. Absent when made for none, when that"
                    + " ride was purged, for anyone who is not a member of the route's team (like"
                    + " createdBy), and in responses that do not report it (a trip stage's"
                    + " route).")
        String createdForRideId,
    @Nullable
        @Schema(
            description =
                "ID (TSID) of the trip this route was made for in the trip sheet"
                    + " (TripRequest.createdRouteSlugs), under the same rules as createdForRideId."
                    + " A route is made for a ride or for a trip, never both.")
        String createdForTripId) {

  /**
   * The route detail.
   *
   * <p>{@code withGeometry} false yields an empty {@code tracks} list rather than tracks holding
   * empty lines — a GeoJSON {@code LineString} with no coordinate is not a valid geometry. It
   * exists for the screens that show a route's name and figures without drawing it; everything
   * else about the payload is identical.
   *
   * @param tags the tags of the route — of the whole batch on the bulk path — from {@code
   *     TagLookup}
   * @param surfaces what is known of the surface of the tracks ({@link RouteSurfaces#NONE} on the
   *     bulk path without geometry: no track is drawn)
   * @param withCreator {@code false} for a caller who is not a member of the team: {@code
   *     createdBy} is left out (docs/LEDGER_*.md API-144)
   * @param gpsSync the caller's sync statuses of the route — of the whole batch on the bulk path —
   *     from {@code GpsSyncLookup}
   * @param permissions the caller's rights, from the {@code CallerRoles} that also decides {@code
   *     withCreator} (docs/LEDGER_*.md API-176)
   * @param lineages the parents of the variants of the batch, from {@code RouteLineageLookup}
   *     (docs/LEDGER_*.md API-246); {@code createdForRideId} follows {@code withCreator}
   */
  public static RouteDetailDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      boolean withGeometry,
      RouteSurfaces surfaces,
      boolean withCreator,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions,
      RouteLineages lineages) {
    return new RouteDetailDto(
        TsidUtils.toString(route.getId()),
        route.getSlug(),
        TeamPublicationDto.from(route.getTeam(), permissions.teamAccessible(route.getTeam())),
        route.getName(),
        MediaDto.from(route, assetService),
        route.getDistance(),
        route.getElevationGain(),
        route.getElevationLoss(),
        ElevationState.orHd(route.getElevationState()),
        route.getSurfaceType(),
        route.getVisibility(),
        route.getStart(),
        route.getEnd(),
        withCreator ? PublicUserDto.from(route.getCreatedBy()) : null,
        route.getCreatedAt(),
        route.getUpdatedAt(),
        withGeometry
            ? route.getTracks().stream()
                .map(t -> TrackDto.from(t, namedPoints(route), surfaces.of(t.getId())))
                .toList()
            : List.of(),
        sortedWaypoints(route),
        route.isDeleted(),
        commentCounts.forEntity(route.getId()),
        tags.forContent(route.getId()),
        gpsSync.fieldFor(route.getId()),
        permissions.of(route),
        route.isExcludedFromGenerator(),
        lineages.forRoute(route.getId()),
        withCreator && route.getCreatedForRideId() != null
            ? TsidUtils.toString(route.getCreatedForRideId())
            : null,
        withCreator && route.getCreatedForTripId() != null
            ? TsidUtils.toString(route.getCreatedForTripId())
            : null);
  }

  /** The route's waypoints, to name the climbs they mark (docs/LEDGER_*.md API-10). */
  private static List<NamedPoint> namedPoints(Route route) {
    return route.getWaypoints().stream()
        .map(w ->
            new NamedPoint(
                w.getName(),
                w.getGeometry().getPosition().getLat(),
                w.getGeometry().getPosition().getLon(),
                w.typeOrInfo() == WaypointType.SUMMIT))
        .toList();
  }

  /**
   * The waypoints by distance along the route, those off the track last (docs/LEDGER_*.md WEB-100,
   * C3c); the id breaks ties so the order is stable.
   */
  private static List<WaypointDto> sortedWaypoints(Route route) {
    return route.getWaypoints().stream()
        .sorted(
            Comparator.comparing(
                    GpxWaypoint::getDistanceM,
                    Comparator.nullsLast(Comparator.<Double>naturalOrder()))
                .thenComparing(GpxWaypoint::getId))
        .map(WaypointDto::from)
        .toList();
  }
}

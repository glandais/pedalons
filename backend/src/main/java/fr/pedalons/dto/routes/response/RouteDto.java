package fr.pedalons.dto.routes.response;

import fr.pedalons.common.MarkdownExcerpt;
import fr.pedalons.common.TsidUtils;
import fr.pedalons.domain.asset.TrackExtent;
import fr.pedalons.domain.route.Route;
import fr.pedalons.dto.comments.response.CommentCounts;
import fr.pedalons.dto.common.ContentPermissionsDto;
import fr.pedalons.dto.common.GeoJsonPoint;
import fr.pedalons.dto.common.asset.MediaDto;
import fr.pedalons.dto.common.asset.TrackExtentDto;
import fr.pedalons.dto.gps.response.RouteGpsSyncStatusDto;
import fr.pedalons.dto.gps.response.RouteGpsSyncStatuses;
import fr.pedalons.dto.publications.response.TeamPublicationDto;
import fr.pedalons.dto.tags.response.ContentTags;
import fr.pedalons.dto.tags.response.TagDto;
import fr.pedalons.dto.validation.ValidateSchema;
import fr.pedalons.enums.AssetType;
import fr.pedalons.enums.ElevationState;
import fr.pedalons.enums.ListViewMode;
import fr.pedalons.enums.SurfaceType;
import fr.pedalons.enums.Visibility;
import fr.pedalons.enums.WindDirection;
import fr.pedalons.service.asset.AssetService;
import fr.pedalons.service.asset.ThumbnailLookup.ThemedThumbnail;
import fr.pedalons.service.common.ContentPermissions;
import java.time.Instant;
import java.util.List;
import org.eclipse.microprofile.openapi.annotations.media.Schema;
import org.geolatte.geom.G2D;
import org.geolatte.geom.Point;
import org.jspecify.annotations.Nullable;

/**
 * Route DTO for list view.
 */
@Schema(description = "Route summary data")
@ValidateSchema
public record RouteDto(
    @Schema(description = "Route ID (TSID)", required = true) String id,
    @Schema(description = "Route slug", required = true) String slug,
    @Schema(description = "Team", required = true) TeamPublicationDto team,
    @Schema(description = "Route name", required = true) String name,
    @Schema(description = "Route description", required = true) MediaDto media,
    @Nullable
        @Schema(
            description =
                "Plain-text opening of the description, flattened (links become their label) and"
                    + " cut on a word boundary at about 200 characters. Null when the description"
                    + " holds no text. Lets a list row render its two lines without the description"
                    + " being sent at all — see the 'view' parameter.")
        String excerpt,
    @Nullable
        @Schema(
            description =
                "URL template of the route's thumbnail, light variant if there is one, else dark."
                    + " Saves a compact row from carrying media.assets just to find the map"
                    + " preview. Opaque URL: may carry a query string; substitute {size} only.")
        String thumbnailUrl,
    @Nullable
        @Schema(
            description =
                "Where the tracks are in the thumbnail, the same for its light and dark variants."
                    + " Null for a thumbnail not redrawn yet: show it as any picture. Without a"
                    + " thumbnail, null too, except in the answer of a save, which says where the"
                    + " tracks will be in the one about to be drawn.")
        TrackExtentDto thumbnailExtent,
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
    @Schema(description = "Creation timestamp", required = true) Instant createdAt,
    @Schema(
            description =
                "Last edit of the route's own content: what ?updatedSince= compares with. Comment"
                    + " counts, thumbnails, the elevation state and the surface can change without"
                    + " it.",
            required = true)
        Instant updatedAt,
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
                    + " service, or a response that does not report it (create, update).")
        List<RouteGpsSyncStatusDto> gpsSyncStatuses,
    @Schema(
            description =
                "What the caller may do with the route: edit, delete, comment. A list row and the"
                    + " route of a stage carry no allowedVisibilities; the detail"
                    + " (RouteDetailDto) does.",
            required = true)
        ContentPermissionsDto permissions,
    @Nullable @Schema(implementation = GeoJsonPoint.class, description = "First point of the route")
        Point<G2D> start,
    @Nullable @Schema(implementation = GeoJsonPoint.class, description = "Last point of the route")
        Point<G2D> end,
    @Nullable
        @Schema(
            description =
                "The wind this route suits, as the compass sector it blows from: the route's mean"
                    + " bearing away from its start (WindEstimator), so a wind from this sector is"
                    + " ahead on the way out and behind on the way home. Same convention as the"
                    + " weather's wind direction: a forecast wind from the same sector suits the"
                    + " route, from the opposite one it is a headwind home. Absent when it cannot"
                    + " be estimated (out-and-back, too few points)")
        WindDirection windDirection,
    @Nullable
        @Schema(
            description =
                "When the latest ride using this route in one of its groups leaves (the first"
                    + " departure of that ride's groups) — drafts and"
                    + " cancelled ones included, deleted ones and trip stages"
                    + " not; may be ahead of now. Only sent to the organisers and administrators"
                    + " of the route's team and to platform admins: absent for anyone else, and"
                    + " absent for a route no ride uses.")
        Instant lastUsedAt,
    @Nullable
        @Schema(
            description =
                "The route this one was made as a variant of in the ride sheet, with their shared"
                    + " length. Absent when there is none, when it is deleted, when the caller"
                    + " could not find it in a list of the team's routes (an unlisted or team-only"
                    + " parent is not named to someone outside the team, even if readable by link),"
                    + " and in responses that do not report it (a trip stage's route).")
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

  public static RouteDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions) {
    return from(route, assetService, commentCounts, tags, gpsSync, permissions, ListViewMode.FULL);
  }

  public static RouteDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions,
      @Nullable ListViewMode view) {
    return from(
        route, assetService, commentCounts, tags, gpsSync, permissions, view, RouteLastUses.NONE);
  }

  /**
   * @param tags the tags of this whole page, resolved in one query by {@code TagLookup}
   * @param gpsSync the caller's sync statuses of this whole page, resolved at once by {@code
   *     GpsSyncLookup} — never one lookup per row
   * @param view {@link ListViewMode#COMPACT} leaves the description and the asset inventory out of the
   *     row; {@code excerpt} and {@code thumbnailUrl} carry what it renders instead
   * @param permissions the caller's rights on the page, from one {@code CallerRoles} resolved for
   *     the whole page (docs/LEDGER_*.md API-176)
   * @param lastUses the last-use dates of this whole page, resolved at once by {@code
   *     RouteLastUseLookup} (docs/LEDGER_*.md API-232)
   */
  public static RouteDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions,
      @Nullable ListViewMode view,
      RouteLastUses lastUses) {
    return from(
        route,
        assetService,
        commentCounts,
        tags,
        gpsSync,
        permissions,
        view,
        lastUses,
        RouteLineages.NONE,
        false);
  }

  /**
   * @param lineages the parents of the variants of this whole page, resolved at once by {@code
   *     RouteLineageLookup} (docs/LEDGER_*.md API-246)
   * @param seesMembers whether the caller is a member of the route's team (or a platform admin):
   *     {@code createdForRideId} is only sent to them, like a creator's name
   */
  public static RouteDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions,
      @Nullable ListViewMode view,
      RouteLastUses lastUses,
      RouteLineages lineages,
      boolean seesMembers) {
    return from(
        route,
        assetService,
        commentCounts,
        tags,
        gpsSync,
        permissions,
        view,
        lastUses,
        lineages,
        seesMembers,
        null);
  }

  /**
   * @param extentToCome for the answer of a save, where the tracks will be in the thumbnail about
   *     to be drawn; sent only without a thumbnail (docs/LEDGER_*.md OPS-78)
   */
  public static RouteDto from(
      Route route,
      AssetService assetService,
      CommentCounts commentCounts,
      ContentTags tags,
      RouteGpsSyncStatuses gpsSync,
      ContentPermissions permissions,
      @Nullable ListViewMode view,
      RouteLastUses lastUses,
      RouteLineages lineages,
      boolean seesMembers,
      @Nullable TrackExtent extentToCome) {
    ThemedThumbnail thumbnail =
        ThemedThumbnail.of(
            route, AssetType.ROUTE_THUMBNAIL_LIGHT, AssetType.ROUTE_THUMBNAIL_DARK, assetService);
    return new RouteDto(
        TsidUtils.toString(route.getId()),
        route.getSlug(),
        TeamPublicationDto.from(route.getTeam(), permissions.teamAccessible(route.getTeam())),
        route.getName(),
        MediaDto.from(route, assetService, view),
        MarkdownExcerpt.of(route.getMarkdown()),
        thumbnail != null ? thumbnail.collapsed() : null,
        thumbnail != null ? thumbnail.extent() : TrackExtentDto.fromNullable(extentToCome),
        route.getDistance(),
        route.getElevationGain(),
        route.getElevationLoss(),
        ElevationState.orHd(route.getElevationState()),
        route.getSurfaceType(),
        route.getVisibility(),
        route.getCreatedAt(),
        route.getUpdatedAt(),
        route.isDeleted(),
        commentCounts.forEntity(route.getId()),
        tags.forContent(route.getId()),
        gpsSync.fieldFor(route.getId()),
        permissions.of(route),
        route.getStart(),
        route.getEnd(),
        route.getWindDirection(),
        lastUses.forRoute(route.getId()),
        lineages.forRoute(route.getId()),
        seesMembers && route.getCreatedForRideId() != null
            ? TsidUtils.toString(route.getCreatedForRideId())
            : null,
        seesMembers && route.getCreatedForTripId() != null
            ? TsidUtils.toString(route.getCreatedForTripId())
            : null);
  }
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'content_permissions_dto.dart';
import 'elevation_state.dart';
import 'instant.dart';
import 'media_dto.dart';
import 'route_dto_end.dart';
import 'route_dto_start.dart';
import 'route_gps_sync_status_dto.dart';
import 'route_lineage_dto.dart';
import 'surface_type.dart';
import 'tag_dto.dart';
import 'team_publication_dto.dart';
import 'track_extent_dto.dart';
import 'visibility.dart';
import 'wind_direction.dart';

part 'route_dto.freezed.dart';
part 'route_dto.g.dart';

/// Route summary data
@Freezed()
abstract class RouteDto with _$RouteDto {
  const factory RouteDto({
    /// Route ID (TSID)
    required String id,

    /// Route slug
    required String slug,

    /// Team
    required TeamPublicationDto team,

    /// Route name
    required String name,

    /// Route description
    required MediaDto media,

    /// Distance in meters
    required double distance,

    /// Total elevation gain in meters
    required double elevationGain,

    /// Total elevation loss in meters
    required double elevationLoss,

    /// Where the elevation profile stands. PENDING: the fast profile (Mapterhorn) is stored and the precise IGN LiDAR HD recomputation is scheduled. HD: the precise profile. FAST: the fast profile is kept, the HD recomputation failed.
    required String elevationState,

    /// Surface type
    required String surfaceType,

    /// Whether the route is public
    required String visibility,

    /// Creation timestamp
    required String createdAt,

    /// Last edit of the route's own content: what ?updatedSince= compares with. Comment counts, thumbnails, the elevation state and the surface can change without it.
    required String updatedAt,

    /// Whether the route is soft-deleted
    required bool deleted,

    /// The team's ROUTE tags the route carries, sorted by label. Empty when it carries none.
    required List<TagDto> tags,

    /// What the caller may do with the route: edit, delete, comment. A list row and the route of a stage carry no allowedVisibilities; the detail (RouteDetailDto) does.
    required ContentPermissionsDto permissions,

    /// Plain-text opening of the description, flattened (links become their label) and cut on a word boundary at about 200 characters. Null when the description holds no text. Lets a list row render its two lines without the description being sent at all — see the 'view' parameter.
    String? excerpt,

    /// URL template of the route's thumbnail, light variant if there is one, else dark. Saves a compact row from carrying media.assets just to find the map preview. Opaque URL: may carry a query string; substitute {size} only.
    String? thumbnailUrl,

    /// Where the tracks are in the thumbnail, the same for its light and dark variants. Null for a thumbnail not redrawn yet: show it as any picture. Without a thumbnail, null too, except in the answer of a save, which says where the tracks will be in the one about to be drawn.
    TrackExtentDto? thumbnailExtent,

    /// Number of comments, replies included. Absent when the caller may not read the comments of this route — comments are members-only, so an outsider is told nothing, not even zero.
    int? commentCount,

    /// Where this route stands at each of the caller's GPS services whose automatic sync is on and which hold it (sent for one of their rides or trip stages, or uploaded by hand), sorted by service. Only ever about the caller's own connections. Absent when there is none — anonymous caller, no such service, or a response that does not report it (create, update).
    List<RouteGpsSyncStatusDto>? gpsSyncStatuses,

    /// First point of the route
    RouteDtoStart? start,

    /// Last point of the route
    RouteDtoEnd? end,

    /// The wind this route suits, as the compass sector it blows from: the route's mean bearing away from its start (WindEstimator), so a wind from this sector is ahead on the way out and behind on the way home. Same convention as the weather's wind direction: a forecast wind from the same sector suits the route, from the opposite one it is a headwind home. Absent when it cannot be estimated (out-and-back, too few points)
    String? windDirection,

    /// When the latest ride using this route in one of its groups leaves (the first departure of that ride's groups) — drafts and cancelled ones included, deleted ones and trip stages not; may be ahead of now. Only sent to the organisers and administrators of the route's team and to platform admins: absent for anyone else, and absent for a route no ride uses.
    String? lastUsedAt,

    /// The route this one was made as a variant of in the ride sheet, with their shared length. Absent when there is none, when it is deleted, when the caller could not find it in a list of the team's routes (an unlisted or team-only parent is not named to someone outside the team, even if readable by link), and in responses that do not report it (a trip stage's route).
    RouteLineageDto? derivedFrom,

    /// ID (TSID) of the ride this route was made for in the ride sheet (RideRequest.createdRouteSlugs). Kept when the route is later used elsewhere or removed from that ride. Absent when made for none, when that ride was purged, for anyone who is not a member of the route's team (like createdBy), and in responses that do not report it (a trip stage's route).
    String? createdForRideId,

    /// ID (TSID) of the trip this route was made for in the trip sheet (TripRequest.createdRouteSlugs), under the same rules as createdForRideId. A route is made for a ride or for a trip, never both.
    String? createdForTripId,
  }) = _RouteDto;

  factory RouteDto.fromJson(Map<String, Object?> json) =>
      _$RouteDtoFromJson(json);
}

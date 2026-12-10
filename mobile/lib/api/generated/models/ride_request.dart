// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'event_date_time.dart';
import 'group_request.dart';
import 'media_dto.dart';
import 'status.dart';
import 'visibility.dart';

part 'ride_request.freezed.dart';
part 'ride_request.g.dart';

/// Ride request
@Freezed()
abstract class RideRequest with _$RideRequest {
  const factory RideRequest({
    /// Ride name
    required String name,

    /// Ride media
    required MediaDto media,

    /// Ride date/time: a wall time without offset, read in the ride's zone (start place, else the first route of its groups, else team).
    required String dateTime,

    /// Ride status
    required String status,

    /// Visibility level
    required String visibility,

    /// Ride groups to create
    required List<GroupRequest> groups,

    /// Start place ID (TSID)
    String? startPlaceId,

    /// End place ID (TSID)
    String? endPlaceId,

    /// Publication time (for scheduled publishing), a wall time in the ride's zone like dateTime.
    String? publishAt,

    /// IDs (TSID) of the team's RIDE tags the ride carries, replacing the whole set — at most 10, each a tag of this team and of kind RIDE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update.
    List<String>? tagIds,

    /// ID (TSID) of the team's template the ride is created from. On a creation, raises the template's nextNumber by one when it has one. On an update, attaches the ride to that template when it is not already (same nextNumber raise); omitted, it never detaches. Ignored when the template no longer exists or is another team's.
    String? templateId,

    /// When the ride is not TEAM and uses TEAM routes (its groups'), the save is refused with INCOMPATIBLE_VISIBILITY, listing them. Replayed with true, it raises those routes to PUBLIC_UNLISTED in the same transaction, then saves. Omitted or false: refused as before.
    bool? alignVisibility,

    /// The RideDto.version the caller last read. On an update, when it is no longer the ride's (someone saved it since, or a scheduled publication ran), the save is refused with 409 RIDE_VERSION_CONFLICT and nothing changes. Omitted: no check, the last save wins. Ignored on a creation.
    int? expectedVersion,

    /// Routes the caller made for this ride from the ride sheet. Each one that one of this request's groups names, that was created by the caller and that is made for no ride yet is marked as made for this ride (RouteDto.createdForRideId), once and for good. Any other is ignored, without error. Omitted or empty: nothing. At most 50.
    List<String>? createdRouteSlugs,
  }) = _RideRequest;

  factory RideRequest.fromJson(Map<String, Object?> json) =>
      _$RideRequestFromJson(json);
}

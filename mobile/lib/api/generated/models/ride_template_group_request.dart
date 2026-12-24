// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'local_time.dart';
import 'practice.dart';

part 'ride_template_group_request.freezed.dart';
part 'ride_template_group_request.g.dart';

/// Ride template group request
@Freezed()
abstract class RideTemplateGroupRequest with _$RideTemplateGroupRequest {
  const factory RideTemplateGroupRequest({
    /// Group name
    required String name,

    /// Group ID (TSID) - only for updates
    String? id,
    LocalTime? time,

    /// Average speed in km/h
    double? averageSpeed,

    /// Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.
    int? maxParticipants,

    /// What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it.
    String? practice,

    /// Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility).
    String? routeSlug,

    /// True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed.
    bool? clearRoute,

    /// ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.
    String? leaderId,

    /// True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines.
    bool? clearLeader,
  }) = _RideTemplateGroupRequest;

  factory RideTemplateGroupRequest.fromJson(Map<String, Object?> json) =>
      _$RideTemplateGroupRequestFromJson(json);
}

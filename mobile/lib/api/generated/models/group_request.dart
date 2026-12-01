// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'local_time.dart';
import 'practice.dart';

part 'group_request.freezed.dart';
part 'group_request.g.dart';

/// Ride group creation request
@Freezed()
abstract class GroupRequest with _$GroupRequest {
  const factory GroupRequest({
    /// Group name
    required String name,

    /// id
    String? id,
    LocalTime? time,

    /// Average speed in km/h
    double? averageSpeed,

    /// Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.
    int? maxParticipants,

    /// Route slug for this group
    String? routeSlug,

    /// ID (TSID) of the member who leads this group. Must belong to the team owning the ride. Omit or send null for no designated leader — clients then show no leader at all rather than falling back on the ride's creator. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept.
    String? leaderId,

    /// What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it, like averageSpeed.
    String? practice,
  }) = _GroupRequest;

  factory GroupRequest.fromJson(Map<String, Object?> json) =>
      _$GroupRequestFromJson(json);
}

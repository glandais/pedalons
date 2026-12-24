// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'local_time.dart';
import 'practice.dart';
import 'public_user_dto.dart';

part 'ride_template_group_dto.freezed.dart';
part 'ride_template_group_dto.g.dart';

/// Ride template group information
@Freezed()
abstract class RideTemplateGroupDto with _$RideTemplateGroupDto {
  const factory RideTemplateGroupDto({
    /// Group ID (TSID)
    required String id,

    /// Group name
    required String name,

    /// Sort order
    required int sortOrder,

    /// A route is stored but cannot be used: deleted, or TEAM while the template is not.
    required bool routeUnavailable,

    /// A leader is stored but is no longer a member of the team. False when the team has no capitaines.
    required bool leaderUnavailable,
    LocalTime? time,

    /// Average speed in km/h
    double? averageSpeed,

    /// Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity).
    int? maxParticipants,

    /// What the group rides, when the organiser said so; absent otherwise.
    String? practice,

    /// Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable).
    String? routeSlug,

    /// The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader).
    PublicUserDto? leader,
  }) = _RideTemplateGroupDto;

  factory RideTemplateGroupDto.fromJson(Map<String, Object?> json) =>
      _$RideTemplateGroupDtoFromJson(json);
}

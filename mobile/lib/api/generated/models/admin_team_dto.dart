// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'team_tier.dart';
import 'visibility.dart';

part 'admin_team_dto.freezed.dart';
part 'admin_team_dto.g.dart';

/// Admin team view with domain info
@Freezed()
abstract class AdminTeamDto with _$AdminTeamDto {
  const factory AdminTeamDto({
    /// Team ID (TSID)
    required String id,

    /// Team name
    required String name,

    /// Team URL slug
    required String slug,

    /// Domain ID this team belongs to
    required String domainId,

    /// Domain hostname
    required String domainName,

    /// Team visibility
    required String visibility,

    /// Whether any domain user can join this team freely
    required bool joinable,

    /// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps
    required String tier,

    /// Whether its rides have discussions instead of comments
    required bool messagingEnabled,

    /// Is team soft-deleted
    required bool deleted,

    /// Number of members
    required int memberCount,

    /// Team creation timestamp
    required String createdAt,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? visibilityEditable,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? addMemberAllowed,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? enableRoutePlanner,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? publicContentAllowed,

    /// Why the team has its plan, for the platform admin only
    String? tierNote,
  }) = _AdminTeamDto;

  factory AdminTeamDto.fromJson(Map<String, Object?> json) =>
      _$AdminTeamDtoFromJson(json);
}

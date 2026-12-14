// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'team_permissions_dto.freezed.dart';
part 'team_permissions_dto.g.dart';

/// What the caller may create in this team, or change of it, computed by the server from the caller's role in the team and the scopes of the token: an application's token that lacks the scope of the matching endpoint gets false, whatever the role. A scope never grants a right the role does not hold. A creation flag is false when its module is off, for a platform admin too (stricter than the server, which lets a platform admin create content its listings then hide). Always present; all false for an anonymous caller or a non-member.
@Freezed()
abstract class TeamPermissionsDto with _$TeamPermissionsDto {
  const factory TeamPermissionsDto({
    /// Whether the caller may create a ride (POST /teams/{slug}/rides): an organizer or a platform admin, rides and routes on, scope content.
    required bool canCreateRide,

    /// Whether the caller may create a trip (POST /teams/{slug}/trips): an organizer or a platform admin, trips and routes on, scope content.
    required bool canCreateTrip,

    /// Whether the caller may create a route (POST /teams/{slug}/routes): an organizer or a platform admin, routes on, scope content.
    required bool canCreateRoute,

    /// Whether the caller may create a post (POST /teams/{slug}/posts): an organizer or a platform admin, posts on, scope content.
    required bool canCreatePost,

    /// Whether the caller may create an ad (POST /teams/{slug}/classifieds): a member or a platform admin, ads on, scope participate.
    required bool canCreateAd,

    /// Whether the caller may change the team (PUT /teams/{slug}) and its pages: an administrator of the team or a platform admin, scope team_admin. Inviting people or changing roles is never open to an application's token, whatever this says.
    required bool canEditTeam,
  }) = _TeamPermissionsDto;

  factory TeamPermissionsDto.fromJson(Map<String, Object?> json) =>
      _$TeamPermissionsDtoFromJson(json);
}

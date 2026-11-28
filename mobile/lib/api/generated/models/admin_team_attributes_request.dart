// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'team_tier.dart';

part 'admin_team_attributes_request.freezed.dart';
part 'admin_team_attributes_request.g.dart';

/// Platform admin request to update team governance attributes
@Freezed()
abstract class AdminTeamAttributesRequest with _$AdminTeamAttributesRequest {
  const factory AdminTeamAttributesRequest({
    /// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
    @Deprecated('This is marked as deprecated') bool? visibilityEditable,

    /// Deprecated: team admins now set it through TeamRequest.joinable. Still applied when present, so an older client keeps working; omitted: left as it is.
    @Deprecated('This is marked as deprecated') bool? joinable,

    /// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
    @Deprecated('This is marked as deprecated') bool? addMemberAllowed,

    /// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
    @Deprecated('This is marked as deprecated') bool? enableRoutePlanner,

    /// Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
    @Deprecated('This is marked as deprecated') bool? publicContentAllowed,

    /// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
    String? tier,

    /// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
    String? tierNote,
  }) = _AdminTeamAttributesRequest;

  factory AdminTeamAttributesRequest.fromJson(Map<String, Object?> json) =>
      _$AdminTeamAttributesRequestFromJson(json);
}

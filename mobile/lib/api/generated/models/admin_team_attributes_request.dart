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
    /// The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team).
    String? tier,

    /// Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
    String? tierNote,

    /// Turns messaging on or off for the team. On, the comments of its rides become discussions; off, the discussions become comments again and the channels of the groups are closed. Omitted: left as it is. Since 23.8.0
    bool? messagingEnabled,
  }) = _AdminTeamAttributesRequest;

  factory AdminTeamAttributesRequest.fromJson(Map<String, Object?> json) =>
      _$AdminTeamAttributesRequestFromJson(json);
}

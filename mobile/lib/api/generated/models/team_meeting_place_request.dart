// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'team_meeting_place_request.freezed.dart';
part 'team_meeting_place_request.g.dart';

/// Meeting place created with the team (docs/LEDGER_*.md API-303)
@Freezed()
abstract class TeamMeetingPlaceRequest with _$TeamMeetingPlaceRequest {
  const factory TeamMeetingPlaceRequest({
    /// Place name, e.g. the club house or the town hall car park
    required String name,

    /// Address
    String? address,
  }) = _TeamMeetingPlaceRequest;

  factory TeamMeetingPlaceRequest.fromJson(Map<String, Object?> json) =>
      _$TeamMeetingPlaceRequestFromJson(json);
}

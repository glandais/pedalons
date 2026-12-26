// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'team_join_request_dto.dart';

part 'join_request_list_response.freezed.dart';
part 'join_request_list_response.g.dart';

/// Paginated list of a team's pending join requests, oldest first
@Freezed()
abstract class JoinRequestListResponse with _$JoinRequestListResponse {
  const factory JoinRequestListResponse({
    /// Pending requests
    required List<TeamJoinRequestDto> requests,

    /// Total number of pending requests
    required int total,

    /// Current page (0-indexed)
    required int page,

    /// Page size
    required int size,
  }) = _JoinRequestListResponse;

  factory JoinRequestListResponse.fromJson(Map<String, Object?> json) =>
      _$JoinRequestListResponseFromJson(json);
}

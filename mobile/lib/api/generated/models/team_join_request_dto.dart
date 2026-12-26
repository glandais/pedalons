// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'public_user_dto.dart';

part 'team_join_request_dto.freezed.dart';
part 'team_join_request_dto.g.dart';

/// A pending request to join a team
@Freezed()
abstract class TeamJoinRequestDto with _$TeamJoinRequestDto {
  const factory TeamJoinRequestDto({
    /// Request ID (TSID)
    required String id,

    /// Who is asking
    required PublicUserDto user,

    /// When the request was sent
    required String createdAt,

    /// What they wrote, as plain text
    String? message,
  }) = _TeamJoinRequestDto;

  factory TeamJoinRequestDto.fromJson(Map<String, Object?> json) =>
      _$TeamJoinRequestDtoFromJson(json);
}

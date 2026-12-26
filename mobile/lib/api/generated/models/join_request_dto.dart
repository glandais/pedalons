// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'join_request_status.dart';

part 'join_request_dto.freezed.dart';
part 'join_request_dto.g.dart';

/// Where the caller's request to join a team stands
@Freezed()
abstract class JoinRequestDto with _$JoinRequestDto {
  const factory JoinRequestDto({
    /// PENDING or DECLINED
    required String status,

    /// When the request was sent
    required String createdAt,

    /// When the person may ask again, for DECLINED only
    String? retryAt,
  }) = _JoinRequestDto;

  factory JoinRequestDto.fromJson(Map<String, Object?> json) =>
      _$JoinRequestDtoFromJson(json);
}

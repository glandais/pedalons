// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'push_reach_dto.freezed.dart';
part 'push_reach_dto.g.dart';

/// How many people a push notification can reach. Since 23.7.0
@Freezed()
abstract class PushReachDto with _$PushReachDto {
  const factory PushReachDto({
    /// False when the server cannot send push notifications
    required bool available,

    /// How many people the count is about
    required int total,

    /// Rounded down to ten; at least this many. Null when the number could point at someone, or when push is not available. Never who.
    int? reachable,
  }) = _PushReachDto;

  factory PushReachDto.fromJson(Map<String, Object?> json) =>
      _$PushReachDtoFromJson(json);
}

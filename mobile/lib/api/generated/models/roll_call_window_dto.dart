// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';

part 'roll_call_window_dto.freezed.dart';
part 'roll_call_window_dto.g.dart';

/// When a group's roll call is open: from opensAt, up to closesAt excluded
@Freezed()
abstract class RollCallWindowDto with _$RollCallWindowDto {
  const factory RollCallWindowDto({
    /// When the roll call opens
    required String opensAt,

    /// When the roll call closes
    required String closesAt,
  }) = _RollCallWindowDto;

  factory RollCallWindowDto.fromJson(Map<String, Object?> json) =>
      _$RollCallWindowDtoFromJson(json);
}

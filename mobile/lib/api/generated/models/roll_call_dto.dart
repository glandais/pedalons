// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'roll_call_person_dto.dart';

part 'roll_call_dto.freezed.dart';
part 'roll_call_dto.g.dart';

/// The roll call of one group
@Freezed()
abstract class RollCallDto with _$RollCallDto {
  const factory RollCallDto({
    /// Everyone registered in the group, by name
    required List<RollCallPersonDto> people,

    /// How many of them are ticked
    required int presentCount,

    /// When the roll call closes
    required String closesAt,
  }) = _RollCallDto;

  factory RollCallDto.fromJson(Map<String, Object?> json) =>
      _$RollCallDtoFromJson(json);
}

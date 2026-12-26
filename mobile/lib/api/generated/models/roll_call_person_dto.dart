// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'public_user_dto.dart';

part 'roll_call_person_dto.freezed.dart';
part 'roll_call_person_dto.g.dart';

/// One person registered in the group
@Freezed()
abstract class RollCallPersonDto with _$RollCallPersonDto {
  const factory RollCallPersonDto({
    /// The person
    required PublicUserDto user,

    /// Whether they are ticked as there
    required bool present,
  }) = _RollCallPersonDto;

  factory RollCallPersonDto.fromJson(Map<String, Object?> json) =>
      _$RollCallPersonDtoFromJson(json);
}

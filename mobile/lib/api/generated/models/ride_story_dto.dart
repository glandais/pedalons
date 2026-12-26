// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'instant.dart';
import 'public_user_dto.dart';

part 'ride_story_dto.freezed.dart';
part 'ride_story_dto.g.dart';

/// After the ride: who came and how it went
@Freezed()
abstract class RideStoryDto with _$RideStoryDto {
  const factory RideStoryDto({
    /// The last person who wrote
    required PublicUserDto author,

    /// Whether they were the group's capitaine when they wrote
    required bool authorIsLeader,

    /// Whether the caller may report this text
    required bool canReport,
    required String updatedAt,

    /// To send back as expectedVersion
    required int version,

    /// Free text, never a number to add up
    String? turnout,

    /// Plain text about the ride, no markdown
    String? text,
  }) = _RideStoryDto;

  factory RideStoryDto.fromJson(Map<String, Object?> json) =>
      _$RideStoryDtoFromJson(json);
}

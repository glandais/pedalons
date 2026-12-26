// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'ride_story_dto.dart';

part 'ride_group_story_dto.freezed.dart';
part 'ride_group_story_dto.g.dart';

/// One group's place in what was written after a ride
@Freezed()
abstract class RideGroupStoryDto with _$RideGroupStoryDto {
  const factory RideGroupStoryDto({
    /// Group ID (TSID)
    required String groupId,

    /// Whether the caller may write this group's text
    required bool canEdit,

    /// The text; null when nothing is written
    RideStoryDto? story,
  }) = _RideGroupStoryDto;

  factory RideGroupStoryDto.fromJson(Map<String, Object?> json) =>
      _$RideGroupStoryDtoFromJson(json);
}

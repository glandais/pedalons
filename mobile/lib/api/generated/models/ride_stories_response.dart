// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'ride_group_story_dto.dart';

part 'ride_stories_response.freezed.dart';
part 'ride_stories_response.g.dart';

/// What was written after a ride, per group
@Freezed()
abstract class RideStoriesResponse with _$RideStoriesResponse {
  const factory RideStoriesResponse({
    /// The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published.
    required List<RideGroupStoryDto> groups,
  }) = _RideStoriesResponse;

  factory RideStoriesResponse.fromJson(Map<String, Object?> json) =>
      _$RideStoriesResponseFromJson(json);
}

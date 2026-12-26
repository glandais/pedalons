// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'ride_story_request.freezed.dart';
part 'ride_story_request.g.dart';

/// The whole text of one group: a field left out is emptied, both empty removes the text
@Freezed()
abstract class RideStoryRequest with _$RideStoryRequest {
  const factory RideStoryRequest({
    /// Who came, in words, up to 120 characters
    String? turnout,

    /// How the ride went, plain text, up to 2000 characters
    String? text,

    /// The version of the text being replaced; omitted when none was seen. A mismatch is a 409 RIDE_STORY_CONFLICT.
    int? expectedVersion,
  }) = _RideStoryRequest;

  factory RideStoryRequest.fromJson(Map<String, Object?> json) =>
      _$RideStoryRequestFromJson(json);
}

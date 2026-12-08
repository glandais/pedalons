// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'track_extent_dto.freezed.dart';
part 'track_extent_dto.g.dart';

/// The part of a square map thumbnail its tracks take, margin included, as fractions of its side, centred in the picture. To show every track whole in a box of W x H, draw the picture at side min(W / width, H / height), centred, and clip it: up to a box of 3.5:1 the map covers it entirely.
@Freezed()
abstract class TrackExtentDto with _$TrackExtentDto {
  const factory TrackExtentDto({
    /// Fraction of the side, in ]0, 1]
    required double width,

    /// Fraction of the side, in ]0, 1]
    required double height,
  }) = _TrackExtentDto;

  factory TrackExtentDto.fromJson(Map<String, Object?> json) =>
      _$TrackExtentDtoFromJson(json);
}

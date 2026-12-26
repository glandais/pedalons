// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'map_contours_dto.freezed.dart';
part 'map_contours_dto.g.dart';

/// The contour lines served as vector tiles
@Freezed()
abstract class MapContoursDto with _$MapContoursDto {
  const factory MapContoursDto({
    /// Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is 'contours': one line per height, 'ele' in metres, 'level' 1 for a major line and 0 for a minor one.
    required String tileUrl,

    /// Shallowest zoom that has tiles
    required int minZoom,

    /// Deepest zoom that has tiles; a client enlarges them above it
    required int maxZoom,

    /// Credit to show while the lines are on, an HTML fragment with links
    required String attribution,
  }) = _MapContoursDto;

  factory MapContoursDto.fromJson(Map<String, Object?> json) =>
      _$MapContoursDtoFromJson(json);
}

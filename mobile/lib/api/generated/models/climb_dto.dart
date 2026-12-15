// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'climb_category.dart';
import 'climb_name_source.dart';
import 'climb_part_dto.dart';

part 'climb_dto.freezed.dart';
part 'climb_dto.g.dart';

/// Climb segment information
@Freezed()
abstract class ClimbDto with _$ClimbDto {
  const factory ClimbDto({
    /// Start distance from route start in meters
    required int startDistance,

    /// End distance from route start in meters
    required int endDistance,

    /// Elevation gain in meters
    required int elevationGain,

    /// Average gradient percentage
    required num averageGradient,

    /// Maximum gradient percentage
    required num maxGradient,

    /// Gradient segments making up the climb
    required List<ClimbPartDto> parts,

    /// Climb category (HC, 1, 2, 3, 4)
    String? category,

    /// Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there (© OpenStreetMap contributors, ODbL). Null when neither: clients then number the climb ("Climb N"). Never a village, hamlet or other nearest place.
    String? name,

    /// Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle or peak at the top. Null when name is.
    String? nameSource,
  }) = _ClimbDto;

  factory ClimbDto.fromJson(Map<String, Object?> json) =>
      _$ClimbDtoFromJson(json);
}

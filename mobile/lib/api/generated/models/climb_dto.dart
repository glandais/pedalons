// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'climb_category.dart';
import 'climb_kind.dart';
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

    /// Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m
    required num maxGradient,

    /// Gradient segments making up the climb
    required List<ClimbPartDto> parts,

    /// Climb category, from the length in meters times the average gradient in percent: CAT4 from 8000, CAT3 from 16000, CAT2 from 32000, CAT1 from 64000, HC from 80000. Null below 8000: the climb is listed without a category.
    String? category,

    /// Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first, never a WATER, SUPPLY, TOILETS, DANGER, BIKE_SHOP, REGROUP or SPLIT one; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top.
    String? name,

    /// Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is.
    String? nameSource,

    /// The bare place name behind name, as OpenStreetMap gives it (article included: "Le Moucherotte"), so that a client words the climb in its own language ("Climb to Le Moucherotte"). Set only when the backend built the French prefix of name ("Côte de X", "Montée du X"); null for a waypoint, a pass or any name used as is, and when name is. name stays as is for older clients.
    String? namePlace,

    /// The kind of climb of name: COTE ("Côte de X", under 300 m of gain) or MONTEE ("Montée de X"). Set exactly when namePlace is.
    String? nameKind,
  }) = _ClimbDto;

  factory ClimbDto.fromJson(Map<String, Object?> json) =>
      _$ClimbDtoFromJson(json);
}

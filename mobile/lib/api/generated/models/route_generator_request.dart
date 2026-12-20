// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'compass_point.dart';
import 'geo_point.dart';
import 'route_generator_type.dart';
import 'route_generator_unpaved.dart';

part 'route_generator_request.freezed.dart';
part 'route_generator_request.g.dart';

/// What to ask the route generator for
@Freezed()
abstract class RouteGeneratorRequest with _$RouteGeneratorRequest {
  const factory RouteGeneratorRequest({
    /// Wished distance in kilometres, 10 to 200
    required double distanceKm,

    /// Start. Absent: the team's location (400 VALIDATION if it has none)
    GeoPoint? start,

    /// End. Absent: a loop, the route ends where it starts. Present: a one-way route from start to end
    GeoPoint? end,

    /// Wished direction, only used when the end is closer than half the distance (a loop included)
    String? bearing,

    /// From the team's roads (0, only the roads the team rides) to discovery (1, no preference for them); rounded to the hundredth by the engine. Absent: 0.25
    double? discovery,

    /// What to ride. Absent: ROAD
    String? type,

    /// Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0
    int? seed,

    /// How much of the route to ride off pavement: LOW, USUAL or HIGH. Only for GRAVEL and MTB, ignored for ROAD. Absent: USUAL
    String? unpaved,
  }) = _RouteGeneratorRequest;

  factory RouteGeneratorRequest.fromJson(Map<String, Object?> json) =>
      _$RouteGeneratorRequestFromJson(json);
}

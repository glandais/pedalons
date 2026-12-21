// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_usage_dto.dart';

part 'route_usages_response.freezed.dart';
part 'route_usages_response.g.dart';

/// Rides and trips that use a route
@Freezed()
abstract class RouteUsagesResponse with _$RouteUsagesResponse {
  const factory RouteUsagesResponse({
    /// Usages of the route, most recent first
    required List<RouteUsageDto> usages,

    /// How many other rides and trips (each counted once, deleted ones excluded) use the route without being listed in usages because the caller cannot see them. Only a number, never a name, a date or a type. Present only for a caller who may delete the route, so that it can warn before deleting; absent for anybody else, so that the existence of a draft or a private ride never leaks (docs/LEDGER_*.md API-250).
    int? hiddenCount,
  }) = _RouteUsagesResponse;

  factory RouteUsagesResponse.fromJson(Map<String, Object?> json) =>
      _$RouteUsagesResponseFromJson(json);
}

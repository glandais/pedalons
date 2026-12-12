// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'geo_point.dart';
import 'instant.dart';
import 'route_generator_catalog_entry_dto.dart';
import 'route_generator_type.dart';

part 'route_generator_catalog_response.freezed.dart';
part 'route_generator_catalog_response.g.dart';

/// The loops the route generator prepared during the night from the team's usual start: at most one per bearing, for one ride type and one distance band
@Freezed()
abstract class RouteGeneratorCatalogResponse
    with _$RouteGeneratorCatalogResponse {
  const factory RouteGeneratorCatalogResponse({
    /// The ride type served
    required String type,

    /// The distance band served, in kilometres: the one nearest the distance asked
    required int distanceKm,

    /// The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team)
    required List<RouteGeneratorCatalogEntryDto> routes,

    /// The team's usual start: its default start place, otherwise its location. Absent when it has neither
    GeoPoint? start,

    /// When the oldest of the routes was prepared. Absent when nothing is prepared
    String? preparedAt,
  }) = _RouteGeneratorCatalogResponse;

  factory RouteGeneratorCatalogResponse.fromJson(Map<String, Object?> json) =>
      _$RouteGeneratorCatalogResponseFromJson(json);
}

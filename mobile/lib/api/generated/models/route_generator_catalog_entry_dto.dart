// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'compass_point.dart';
import 'generated_route_dto.dart';

part 'route_generator_catalog_entry_dto.freezed.dart';
part 'route_generator_catalog_entry_dto.g.dart';

/// One loop of the route generator's catalog: the one prepared for a bearing
@Freezed()
abstract class RouteGeneratorCatalogEntryDto
    with _$RouteGeneratorCatalogEntryDto {
  const factory RouteGeneratorCatalogEntryDto({
    /// The bearing the loop was asked towards
    required String bearing,

    /// The loop
    required GeneratedRouteDto route,
  }) = _RouteGeneratorCatalogEntryDto;

  factory RouteGeneratorCatalogEntryDto.fromJson(Map<String, Object?> json) =>
      _$RouteGeneratorCatalogEntryDtoFromJson(json);
}

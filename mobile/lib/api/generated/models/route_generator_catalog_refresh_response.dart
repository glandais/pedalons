// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_generator_catalog_refresh_item.dart';

part 'route_generator_catalog_refresh_response.freezed.dart';
part 'route_generator_catalog_refresh_response.g.dart';

/// What the catalog pass did, or would do (dry run)
@Freezed()
abstract class RouteGeneratorCatalogRefreshResponse
    with _$RouteGeneratorCatalogRefreshResponse {
  const factory RouteGeneratorCatalogRefreshResponse({
    /// False when nothing started: the catalog or the generator is off or unconfigured, or a pass is already running
    required bool started,

    /// One entry per served team (dry run only: a started pass answers 202 with no entries, it runs in the background)
    required List<RouteGeneratorCatalogRefreshItem> items,

    /// Identity of the graph the engine serves
    String? graphId,
  }) = _RouteGeneratorCatalogRefreshResponse;

  factory RouteGeneratorCatalogRefreshResponse.fromJson(
    Map<String, Object?> json,
  ) => _$RouteGeneratorCatalogRefreshResponseFromJson(json);
}

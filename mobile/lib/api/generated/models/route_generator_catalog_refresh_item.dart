// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'outcome.dart';
import 'route_generator_type.dart';

part 'route_generator_catalog_refresh_item.freezed.dart';
part 'route_generator_catalog_refresh_item.g.dart';

/// One team of the catalog pass
@Freezed()
abstract class RouteGeneratorCatalogRefreshItem
    with _$RouteGeneratorCatalogRefreshItem {
  const factory RouteGeneratorCatalogRefreshItem({
    /// ID of the team
    required String teamId,

    /// Slug of the team
    required String teamSlug,

    /// PLANNED in a dry run; NO_START when the team has neither a default start place nor a location
    required String outcome,

    /// The ride types prepared
    required List<RouteGeneratorType> types,

    /// Cells planned: types x distance bands x 8 bearings
    required int cells,
  }) = _RouteGeneratorCatalogRefreshItem;

  factory RouteGeneratorCatalogRefreshItem.fromJson(
    Map<String, Object?> json,
  ) => _$RouteGeneratorCatalogRefreshItemFromJson(json);
}

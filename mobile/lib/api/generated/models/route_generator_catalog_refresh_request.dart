// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'route_generator_catalog_refresh_request.freezed.dart';
part 'route_generator_catalog_refresh_request.g.dart';

/// Which teams to prepare the route generator's catalog for now: the nightly pass, by hand
@Freezed()
abstract class RouteGeneratorCatalogRefreshRequest
    with _$RouteGeneratorCatalogRefreshRequest {
  const factory RouteGeneratorCatalogRefreshRequest({
    /// List the teams and cells, without calling the engine or writing anything
    required bool dryRun,

    /// Only this team (default: every served team of every domain)
    String? teamId,
  }) = _RouteGeneratorCatalogRefreshRequest;

  factory RouteGeneratorCatalogRefreshRequest.fromJson(
    Map<String, Object?> json,
  ) => _$RouteGeneratorCatalogRefreshRequestFromJson(json);
}

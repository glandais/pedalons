// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_generator_request.dart';
import 'surface_type.dart';
import 'visibility.dart';

part 'save_generated_route_request.freezed.dart';
part 'save_generated_route_request.g.dart';

/// Saves a proposal of the generator as a route: the server computes the proposals again
@Freezed()
abstract class SaveGeneratedRouteRequest with _$SaveGeneratedRouteRequest {
  const factory SaveGeneratedRouteRequest({
    /// The exact arguments given to generateRoutes
    required RouteGeneratorRequest generation,

    /// The fingerprint of the chosen candidate, as the proposal gave it
    required String fingerprint,

    /// Route name
    required String name,

    /// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
    String? visibility,

    /// Surface type. Omitted: the generation's type, or the original's
    String? surfaceType,
  }) = _SaveGeneratedRouteRequest;

  factory SaveGeneratedRouteRequest.fromJson(Map<String, Object?> json) =>
      _$SaveGeneratedRouteRequestFromJson(json);
}

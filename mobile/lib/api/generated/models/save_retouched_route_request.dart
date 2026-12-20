// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_retouch_request.dart';
import 'surface_type.dart';
import 'visibility.dart';

part 'save_retouched_route_request.freezed.dart';
part 'save_retouched_route_request.g.dart';

/// Saves a proposal of a retouch as a new route, a variant of the original
@Freezed()
abstract class SaveRetouchedRouteRequest with _$SaveRetouchedRouteRequest {
  const factory SaveRetouchedRouteRequest({
    /// The exact arguments given to retouchRoute
    required RouteRetouchRequest retouch,

    /// The fingerprint of the chosen candidate, as the proposal gave it
    required String fingerprint,

    /// Route name
    required String name,

    /// Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC
    String? visibility,

    /// Surface type. Omitted: the generation's type, or the original's
    String? surfaceType,
  }) = _SaveRetouchedRouteRequest;

  factory SaveRetouchedRouteRequest.fromJson(Map<String, Object?> json) =>
      _$SaveRetouchedRouteRequestFromJson(json);
}

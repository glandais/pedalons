// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'route_take_over_request.freezed.dart';
part 'route_take_over_request.g.dart';

/// The variants of a route that a realigned copy of it takes over
@Freezed()
abstract class RouteTakeOverRequest with _$RouteTakeOverRequest {
  const factory RouteTakeOverRequest({
    /// Slug of the route the new route is the realigned copy of
    required String fromRouteSlug,

    /// Metres of the source route the copy keeps: the shared length of every variant taken over is capped at it.
    required double keptM,

    /// Slugs of the variants to take over, at most 50
    required List<String> variantSlugs,
  }) = _RouteTakeOverRequest;

  factory RouteTakeOverRequest.fromJson(Map<String, Object?> json) =>
      _$RouteTakeOverRequestFromJson(json);
}

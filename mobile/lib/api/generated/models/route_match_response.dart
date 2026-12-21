// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_match_track.dart';

part 'route_match_response.freezed.dart';
part 'route_match_response.g.dart';

/// Lines fitted on the road graph
@Freezed()
abstract class RouteMatchResponse with _$RouteMatchResponse {
  const factory RouteMatchResponse({
    /// One entry per requested line, in the same order
    required List<RouteMatchTrack> tracks,

    /// True when the elevations of a track could not all be read from the elevation source
    required bool elevationFallback,
  }) = _RouteMatchResponse;

  factory RouteMatchResponse.fromJson(Map<String, Object?> json) =>
      _$RouteMatchResponseFromJson(json);
}

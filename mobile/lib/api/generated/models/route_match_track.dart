// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'gpx_import_track.dart';
import 'route_match_flag.dart';

part 'route_match_track.freezed.dart';
part 'route_match_track.g.dart';

/// One fitted line
@Freezed()
abstract class RouteMatchTrack with _$RouteMatchTrack {
  const factory RouteMatchTrack({
    /// The fitted line processed with the FAST elevations, as an imported track: shape is the engine's raw geometry, so the editor loads it exactly like a GPX
    required GpxImportTrack track,

    /// The stretches the engine flags, in the order of the line
    required List<RouteMatchFlag> flags,
  }) = _RouteMatchTrack;

  factory RouteMatchTrack.fromJson(Map<String, Object?> json) =>
      _$RouteMatchTrackFromJson(json);
}

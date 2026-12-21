// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_match_flag_kind.dart';

part 'route_match_flag.freezed.dart';
part 'route_match_flag.g.dart';

/// A stretch of a fitted line the engine points at. It carries its own geometry (line) because the track beside it is resampled and simplified afterwards: indices into the engine's polyline would no longer match its points.
@Freezed()
abstract class RouteMatchFlag with _$RouteMatchFlag {
  const factory RouteMatchFlag({
    required RouteMatchFlagKind kind,

    /// Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from the engine's polyline
    required String line,

    /// Length of the stretch in the fitted line, in metres
    required double lengthM,

    /// Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided. Absent otherwise
    double? addedM,
  }) = _RouteMatchFlag;

  factory RouteMatchFlag.fromJson(Map<String, Object?> json) =>
      _$RouteMatchFlagFromJson(json);
}

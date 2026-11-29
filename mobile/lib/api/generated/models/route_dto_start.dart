// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_dto_start_type_type.dart';

part 'route_dto_start.freezed.dart';
part 'route_dto_start.g.dart';

@Freezed()
abstract class RouteDtoStart with _$RouteDtoStart {
  const factory RouteDtoStart({
    required RouteDtoStartTypeType type,

    /// Coordinates [longitude, latitude]
    required List<double> coordinates,
  }) = _RouteDtoStart;

  factory RouteDtoStart.fromJson(Map<String, Object?> json) =>
      _$RouteDtoStartFromJson(json);
}

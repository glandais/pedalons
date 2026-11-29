// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'route_dto_end_type_type.dart';

part 'route_dto_end.freezed.dart';
part 'route_dto_end.g.dart';

@Freezed()
abstract class RouteDtoEnd with _$RouteDtoEnd {
  const factory RouteDtoEnd({
    required RouteDtoEndTypeType type,

    /// Coordinates [longitude, latitude]
    required List<double> coordinates,
  }) = _RouteDtoEnd;

  factory RouteDtoEnd.fromJson(Map<String, Object?> json) =>
      _$RouteDtoEndFromJson(json);
}

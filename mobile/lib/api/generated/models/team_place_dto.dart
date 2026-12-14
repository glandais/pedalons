// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'geo_json_point.dart';

part 'team_place_dto.freezed.dart';
part 'team_place_dto.g.dart';

@Freezed()
abstract class TeamPlaceDto with _$TeamPlaceDto {
  const factory TeamPlaceDto({
    /// Place ID (TSID)
    required String id,
    required String name,
    required bool startPlace,
    required bool endPlace,
    String? address,
    String? link,
    GeoJsonPoint? geometry,

    /// Internal notes, organizers and admins only
    String? notes,
  }) = _TeamPlaceDto;

  factory TeamPlaceDto.fromJson(Map<String, Object?> json) =>
      _$TeamPlaceDtoFromJson(json);
}

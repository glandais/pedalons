// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'departure_weather_dto.dart';
import 'instant.dart';
import 'weather_attribution_dto.dart';

part 'point_weather_dto.freezed.dart';
part 'point_weather_dto.g.dart';

/// The weather at one point and one instant, read from the server's cache
@Freezed()
abstract class PointWeatherDto with _$PointWeatherDto {
  const factory PointWeatherDto({
    /// The forecast at the point at the instant. OK and STALE carry conditions; UNAVAILABLE: the server has asked for it, read again a few seconds later; NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already past.
    required DepartureWeatherDto departure,

    /// The credit the forecast's licence asks for
    required WeatherAttributionDto attribution,

    /// For NOT_YET_AVAILABLE: when the forecast opens, seven days before the instant
    String? availableFrom,
  }) = _PointWeatherDto;

  factory PointWeatherDto.fromJson(Map<String, Object?> json) =>
      _$PointWeatherDtoFromJson(json);
}

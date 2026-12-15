// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'ride_dto.dart';

part 'ride_series_response.freezed.dart';
part 'ride_series_response.g.dart';

/// Rides created from a ride template
@Freezed()
abstract class RideSeriesResponse with _$RideSeriesResponse {
  const factory RideSeriesResponse({
    /// The rides created, in chronological order
    required List<RideDto> rides,
  }) = _RideSeriesResponse;

  factory RideSeriesResponse.fromJson(Map<String, Object?> json) =>
      _$RideSeriesResponseFromJson(json);
}

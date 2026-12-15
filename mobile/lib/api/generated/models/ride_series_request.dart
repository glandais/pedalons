// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'event_date_time.dart';

part 'ride_series_request.freezed.dart';
part 'ride_series_request.g.dart';

/// Rides to create from a ride template, one per date
@Freezed()
abstract class RideSeriesRequest with _$RideSeriesRequest {
  const factory RideSeriesRequest({
    /// The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order.
    required List<EventDateTime> dateTimes,
  }) = _RideSeriesRequest;

  factory RideSeriesRequest.fromJson(Map<String, Object?> json) =>
      _$RideSeriesRequestFromJson(json);
}

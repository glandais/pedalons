// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'local_time.dart';

part 'ride_series_publication.freezed.dart';
part 'ride_series_publication.g.dart';

/// When each ride of a programme publishes itself, relative to its date
@Freezed()
abstract class RideSeriesPublication with _$RideSeriesPublication {
  const factory RideSeriesPublication({
    /// Days before the ride's date, 0 to 30
    required int daysBefore,

    /// Wall time of the publication, in the ride's zone
    required String time,
  }) = _RideSeriesPublication;

  factory RideSeriesPublication.fromJson(Map<String, Object?> json) =>
      _$RideSeriesPublicationFromJson(json);
}

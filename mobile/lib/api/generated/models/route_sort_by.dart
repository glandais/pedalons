// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum RouteSortBy {
  @JsonValue('DISTANCE')
  distance('DISTANCE'),
  @JsonValue('ELEVATION_GAIN')
  elevationGain('ELEVATION_GAIN'),
  @JsonValue('HILLINESS')
  hilliness('HILLINESS'),
  @JsonValue('DATE_TIME')
  dateTime('DATE_TIME'),
  @JsonValue('UPDATED_AT')
  updatedAt('UPDATED_AT'),
  @JsonValue('LAST_USED')
  lastUsed('LAST_USED'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const RouteSortBy(this.json);

  factory RouteSortBy.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<RouteSortBy> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

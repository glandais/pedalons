// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum TrackTraffic {
  @JsonValue('CALM')
  calm('CALM'),
  @JsonValue('MODERATE')
  moderate('MODERATE'),
  @JsonValue('BUSY')
  busy('BUSY'),
  @JsonValue('HEAVY')
  heavy('HEAVY'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const TrackTraffic(this.json);

  factory TrackTraffic.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<TrackTraffic> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

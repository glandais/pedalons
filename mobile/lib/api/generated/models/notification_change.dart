// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum NotificationChange {
  @JsonValue('DATE_TIME')
  dateTime('DATE_TIME'),
  @JsonValue('START_PLACE')
  startPlace('START_PLACE'),
  @JsonValue('ROUTE')
  route('ROUTE'),
  @JsonValue('ROUTE_CHANGED')
  routeChanged('ROUTE_CHANGED'),
  @JsonValue('REINSTATED')
  reinstated('REINSTATED'),
  @JsonValue('MESSAGE')
  message('MESSAGE'),
  @JsonValue('JOIN_REQUESTED')
  joinRequested('JOIN_REQUESTED'),
  @JsonValue('JOIN_ACCEPTED')
  joinAccepted('JOIN_ACCEPTED'),
  @JsonValue('JOIN_DECLINED')
  joinDeclined('JOIN_DECLINED'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const NotificationChange(this.json);

  factory NotificationChange.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<NotificationChange> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

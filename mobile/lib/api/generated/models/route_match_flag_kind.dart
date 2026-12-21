// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum RouteMatchFlagKind {
  @JsonValue('ON_FOOT')
  onFoot('ON_FOOT'),
  @JsonValue('WRONG_WAY')
  wrongWay('WRONG_WAY'),
  @JsonValue('OFF_NETWORK')
  offNetwork('OFF_NETWORK'),
  @JsonValue('DETOUR')
  detour('DETOUR'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const RouteMatchFlagKind(this.json);

  factory RouteMatchFlagKind.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<RouteMatchFlagKind> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

/// How a client shades the relief over a basemap: FULL draws the shadows and the light, SHADOW the shadows only (the light would veil an aerial or a dark map), NONE nothing (the basemap already draws its relief)
@JsonEnum()
enum HillshadeMode {
  @JsonValue('FULL')
  full('FULL'),
  @JsonValue('SHADOW')
  shadow('SHADOW'),
  @JsonValue('NONE')
  none('NONE'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const HillshadeMode(this.json);

  factory HillshadeMode.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<HillshadeMode> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

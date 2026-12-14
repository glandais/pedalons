// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum OAuthScope {
  @JsonValue('OPENID')
  openid('OPENID'),
  @JsonValue('PROFILE')
  profile('PROFILE'),
  @JsonValue('EMAIL')
  email('EMAIL'),
  @JsonValue('READ')
  read('READ'),
  @JsonValue('PARTICIPATE')
  participate('PARTICIPATE'),
  @JsonValue('CONTENT')
  content('CONTENT'),
  @JsonValue('TEAM_ADMIN')
  teamAdmin('TEAM_ADMIN'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const OAuthScope(this.json);

  factory OAuthScope.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<OAuthScope> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

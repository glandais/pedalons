// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum ConversationReadPolicy {
  @JsonValue('TEAM')
  team('TEAM'),
  @JsonValue('ORGANIZERS')
  organizers('ORGANIZERS'),
  @JsonValue('ADMINS')
  admins('ADMINS'),
  @JsonValue('REGISTERED')
  registered('REGISTERED'),
  @JsonValue('MEMBERS')
  members('MEMBERS'),
  @JsonValue('DOMAIN')
  domain('DOMAIN'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const ConversationReadPolicy(this.json);

  factory ConversationReadPolicy.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<ConversationReadPolicy> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

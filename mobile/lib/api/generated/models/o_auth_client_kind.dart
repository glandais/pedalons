// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

/// REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted
@JsonEnum()
enum OAuthClientKind {
  @JsonValue('REGISTERED')
  registered('REGISTERED'),
  @JsonValue('BUILTIN')
  builtin('BUILTIN'),
  @JsonValue('METADATA_DOCUMENT')
  metadataDocument('METADATA_DOCUMENT'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const OAuthClientKind(this.json);

  factory OAuthClientKind.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<OAuthClientKind> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

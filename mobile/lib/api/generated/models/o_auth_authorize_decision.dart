// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

@JsonEnum()
enum OAuthAuthorizeDecision {
  @JsonValue('ASK')
  ask('ASK'),
  @JsonValue('ISSUE')
  issue('ISSUE'),
  @JsonValue('RETURN_ERROR')
  returnError('RETURN_ERROR'),
  @JsonValue('OFFER_RETURN')
  offerReturn('OFFER_RETURN'),

  /// Default value for all unparsed values, allows backward compatibility when adding new values on the backend.
  $unknown(null);

  const OAuthAuthorizeDecision(this.json);

  factory OAuthAuthorizeDecision.fromJson(String json) => values.firstWhere(
    (e) => e.json == json,
    orElse: () => $unknown,
  );

  final String? json;

  String toJson() => json ?? 'null';

  @override
  String toString() => json ?? super.toString();

  /// Returns all defined enum values excluding the $unknown value.
  static List<OAuthAuthorizeDecision> get $valuesDefined =>
      values.where((value) => value != $unknown).toList();
}

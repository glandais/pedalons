// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'o_auth_reauthentication_response.freezed.dart';
part 'o_auth_reauthentication_response.g.dart';

/// Proof of when an authorization request asking for a new sign-in was seen
@Freezed()
abstract class OAuthReauthenticationResponse
    with _$OAuthReauthenticationResponse {
  const factory OAuthReauthenticationResponse({
    /// Opaque value to send back once signed in again, as reauthentication of GET and POST /api/oauth/authorize
    required String ticket,

    /// Seconds the ticket is good for
    required int expiresIn,
  }) = _OAuthReauthenticationResponse;

  factory OAuthReauthenticationResponse.fromJson(Map<String, Object?> json) =>
      _$OAuthReauthenticationResponseFromJson(json);
}

// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'o_auth_reauthentication_request.freezed.dart';
part 'o_auth_reauthentication_request.g.dart';

/// The authorization request a re-authentication ticket is taken for
@Freezed()
abstract class OAuthReauthenticationRequest
    with _$OAuthReauthenticationRequest {
  const factory OAuthReauthenticationRequest({
    /// client_id of the request
    required String clientId,

    /// redirect_uri of the request
    required String redirectUri,

    /// code_challenge of the request
    required String codeChallenge,

    /// state of the request, absent when it has none
    String? state,

    /// scope of the request, absent when it has none
    String? scope,

    /// nonce of the request, absent when it has none
    String? nonce,

    /// resource of the request, absent when it has none
    String? resource,
  }) = _OAuthReauthenticationRequest;

  factory OAuthReauthenticationRequest.fromJson(Map<String, Object?> json) =>
      _$OAuthReauthenticationRequestFromJson(json);
}

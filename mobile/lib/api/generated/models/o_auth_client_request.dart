// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'o_auth_client_request.freezed.dart';
part 'o_auth_client_request.g.dart';

/// An application to declare, or its new name and return addresses
@Freezed()
abstract class OAuthClientRequest with _$OAuthClientRequest {
  const factory OAuthClientRequest({
    /// Shown on the consent screen; 60 characters at most
    required String name,

    /// Return addresses (redirect_uri), 1 to 5: https, http://127.0.0.1 or http://[::1] (any port at authorization), or a private scheme named after a reversed domain. Compared exactly at authorization.
    required List<String> redirectUris,
  }) = _OAuthClientRequest;

  factory OAuthClientRequest.fromJson(Map<String, Object?> json) =>
      _$OAuthClientRequestFromJson(json);
}

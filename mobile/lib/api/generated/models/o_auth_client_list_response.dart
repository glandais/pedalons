// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'o_auth_client_dto.dart';

part 'o_auth_client_list_response.freezed.dart';
part 'o_auth_client_list_response.g.dart';

/// The current user's applications and the limits that apply
@Freezed()
abstract class OAuthClientListResponse with _$OAuthClientListResponse {
  const factory OAuthClientListResponse({
    /// Newest first
    required List<OAuthClientDto> items,

    /// Applications one account may declare
    required int maxClients,

    /// Return addresses one application may declare
    required int maxRedirectUris,

    /// The OpenID Connect discovery document of this domain's authorization server
    required String discoveryUrl,
  }) = _OAuthClientListResponse;

  factory OAuthClientListResponse.fromJson(Map<String, Object?> json) =>
      _$OAuthClientListResponseFromJson(json);
}

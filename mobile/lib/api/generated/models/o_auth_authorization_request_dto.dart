// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'o_auth_redirect_kind.dart';

part 'o_auth_authorization_request_dto.freezed.dart';
part 'o_auth_authorization_request_dto.g.dart';

/// What the consent screen shows, read from a validated authorization request
@Freezed()
abstract class OAuthAuthorizationRequestDto
    with _$OAuthAuthorizationRequestDto {
  const factory OAuthAuthorizationRequestDto({
    /// The application's public client_id
    required String clientId,

    /// The name its owner registered — not verified by the platform
    required String applicationName,

    /// The redirect_uri as sent, found among the registered ones
    required String redirectUri,

    /// The kind of the registered address it matched
    required String redirectKind,

    /// Scopes the server knows among those asked (openid, profile, email)
    required List<String> scopes,

    /// Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207)
    required String denyRedirectUri,
  }) = _OAuthAuthorizationRequestDto;

  factory OAuthAuthorizationRequestDto.fromJson(Map<String, Object?> json) =>
      _$OAuthAuthorizationRequestDtoFromJson(json);
}

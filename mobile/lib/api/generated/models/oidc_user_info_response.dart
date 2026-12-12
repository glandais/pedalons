// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'oidc_user_info_response.freezed.dart';
part 'oidc_user_info_response.g.dart';

/// OpenID Connect UserInfo claims of the signed-in user
@Freezed()
abstract class OidcUserInfoResponse with _$OidcUserInfoResponse {
  const factory OidcUserInfoResponse({
    /// The person's id: the sub of the id_token
    required String sub,

    /// Display name
    required String name,

    /// E-mail address
    required String email,

    /// Whether the e-mail address was verified
    @JsonKey(name: 'email_verified') required bool emailVerified,

    /// Absolute URL of the avatar; absent without one
    String? picture,

    /// BCP-47 language tag; absent when not chosen
    String? locale,

    /// IANA time zone; absent when not chosen
    String? zoneinfo,
  }) = _OidcUserInfoResponse;

  factory OidcUserInfoResponse.fromJson(Map<String, Object?> json) =>
      _$OidcUserInfoResponseFromJson(json);
}

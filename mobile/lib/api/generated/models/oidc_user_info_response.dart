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

    /// Display name; with the profile scope only
    String? name,

    /// E-mail address; with the email scope only
    String? email,

    /// Whether the e-mail address was verified; with the email scope only
    @JsonKey(name: 'email_verified') bool? emailVerified,

    /// Absolute URL of the avatar; with the profile scope, absent without an avatar
    String? picture,

    /// BCP-47 language tag; with the profile scope, absent when not chosen
    String? locale,

    /// IANA time zone; with the profile scope, absent when not chosen
    String? zoneinfo,
  }) = _OidcUserInfoResponse;

  factory OidcUserInfoResponse.fromJson(Map<String, Object?> json) =>
      _$OidcUserInfoResponseFromJson(json);
}

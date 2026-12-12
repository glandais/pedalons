// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

part 'oauth_revoke_request.freezed.dart';
part 'oauth_revoke_request.g.dart';

@Freezed()
abstract class OauthRevokeRequest with _$OauthRevokeRequest {
  const factory OauthRevokeRequest({
    String? token,
    @JsonKey(name: 'token_type_hint') String? tokenTypeHint,
    @JsonKey(name: 'client_id') String? clientId,
  }) = _OauthRevokeRequest;

  factory OauthRevokeRequest.fromJson(Map<String, Object?> json) =>
      _$OauthRevokeRequestFromJson(json);
}

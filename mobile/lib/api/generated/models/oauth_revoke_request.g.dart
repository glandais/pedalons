// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'oauth_revoke_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OauthRevokeRequest _$OauthRevokeRequestFromJson(Map<String, dynamic> json) =>
    _OauthRevokeRequest(
      token: json['token'] as String?,
      tokenTypeHint: json['token_type_hint'] as String?,
      clientId: json['client_id'] as String?,
    );

Map<String, dynamic> _$OauthRevokeRequestToJson(_OauthRevokeRequest instance) =>
    <String, dynamic>{
      'token': instance.token,
      'token_type_hint': instance.tokenTypeHint,
      'client_id': instance.clientId,
    };

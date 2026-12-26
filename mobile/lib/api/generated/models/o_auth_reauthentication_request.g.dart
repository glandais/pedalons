// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_reauthentication_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthReauthenticationRequest _$OAuthReauthenticationRequestFromJson(
  Map<String, dynamic> json,
) => _OAuthReauthenticationRequest(
  clientId: json['clientId'] as String,
  redirectUri: json['redirectUri'] as String,
  codeChallenge: json['codeChallenge'] as String,
  state: json['state'] as String?,
  scope: json['scope'] as String?,
  nonce: json['nonce'] as String?,
  resource: json['resource'] as String?,
);

Map<String, dynamic> _$OAuthReauthenticationRequestToJson(
  _OAuthReauthenticationRequest instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'redirectUri': instance.redirectUri,
  'codeChallenge': instance.codeChallenge,
  'state': instance.state,
  'scope': instance.scope,
  'nonce': instance.nonce,
  'resource': instance.resource,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_authorization_request_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthAuthorizationRequestDto _$OAuthAuthorizationRequestDtoFromJson(
  Map<String, dynamic> json,
) => _OAuthAuthorizationRequestDto(
  clientId: json['clientId'] as String,
  applicationName: json['applicationName'] as String,
  redirectUri: json['redirectUri'] as String,
  redirectKind: json['redirectKind'] as String,
  scopes: (json['scopes'] as List<dynamic>).map((e) => e as String).toList(),
  denyRedirectUri: json['denyRedirectUri'] as String,
);

Map<String, dynamic> _$OAuthAuthorizationRequestDtoToJson(
  _OAuthAuthorizationRequestDto instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'applicationName': instance.applicationName,
  'redirectUri': instance.redirectUri,
  'redirectKind': instance.redirectKind,
  'scopes': instance.scopes,
  'denyRedirectUri': instance.denyRedirectUri,
};

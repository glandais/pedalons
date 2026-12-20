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
  scopes: (json['scopes'] as List<dynamic>)
      .map((e) => OAuthScope.fromJson(e as String))
      .toList(),
  denyRedirectUri: json['denyRedirectUri'] as String,
  newScopes: (json['newScopes'] as List<dynamic>)
      .map((e) => OAuthScope.fromJson(e as String))
      .toList(),
  decision: json['decision'] as String,
  clientKind: json['clientKind'] as String,
  remembersConsent: json['remembersConsent'] as bool,
  errorRedirectUri: json['errorRedirectUri'] as String?,
  clientHost: json['clientHost'] as String?,
  redirectHost: json['redirectHost'] as String?,
);

Map<String, dynamic> _$OAuthAuthorizationRequestDtoToJson(
  _OAuthAuthorizationRequestDto instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'applicationName': instance.applicationName,
  'redirectUri': instance.redirectUri,
  'redirectKind': instance.redirectKind,
  'scopes': instance.scopes.map((e) => e.toJson()).toList(),
  'denyRedirectUri': instance.denyRedirectUri,
  'newScopes': instance.newScopes.map((e) => e.toJson()).toList(),
  'decision': instance.decision,
  'clientKind': instance.clientKind,
  'remembersConsent': instance.remembersConsent,
  'errorRedirectUri': instance.errorRedirectUri,
  'clientHost': instance.clientHost,
  'redirectHost': instance.redirectHost,
};

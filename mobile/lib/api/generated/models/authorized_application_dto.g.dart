// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'authorized_application_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AuthorizedApplicationDto _$AuthorizedApplicationDtoFromJson(
  Map<String, dynamic> json,
) => _AuthorizedApplicationDto(
  clientId: json['clientId'] as String,
  applicationName: json['applicationName'] as String,
  scopes: (json['scopes'] as List<dynamic>)
      .map((e) => OAuthScope.fromJson(e as String))
      .toList(),
  remembered: json['remembered'] as bool,
  authorizedAt: json['authorizedAt'] as String,
  activeSessions: (json['activeSessions'] as num).toInt(),
  clientKind: json['clientKind'] as String,
  lastUsedAt: json['lastUsedAt'] as String?,
  clientHost: json['clientHost'] as String?,
);

Map<String, dynamic> _$AuthorizedApplicationDtoToJson(
  _AuthorizedApplicationDto instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'applicationName': instance.applicationName,
  'scopes': instance.scopes.map((e) => e.toJson()).toList(),
  'remembered': instance.remembered,
  'authorizedAt': instance.authorizedAt,
  'activeSessions': instance.activeSessions,
  'clientKind': instance.clientKind,
  'lastUsedAt': instance.lastUsedAt,
  'clientHost': instance.clientHost,
};

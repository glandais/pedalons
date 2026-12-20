// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_unregistered_o_auth_client_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminUnregisteredOAuthClientDto _$AdminUnregisteredOAuthClientDtoFromJson(
  Map<String, dynamic> json,
) => _AdminUnregisteredOAuthClientDto(
  clientId: json['clientId'] as String,
  name: json['name'] as String,
  clientKind: OAuthClientKind.fromJson(json['clientKind'] as String),
  domainId: json['domainId'] as String,
  domainName: json['domainName'] as String,
  authorizedMembers: (json['authorizedMembers'] as num).toInt(),
  lastUsedAt: json['lastUsedAt'] as String,
  clientHost: json['clientHost'] as String?,
);

Map<String, dynamic> _$AdminUnregisteredOAuthClientDtoToJson(
  _AdminUnregisteredOAuthClientDto instance,
) => <String, dynamic>{
  'clientId': instance.clientId,
  'name': instance.name,
  'clientKind': instance.clientKind.toJson(),
  'domainId': instance.domainId,
  'domainName': instance.domainName,
  'authorizedMembers': instance.authorizedMembers,
  'lastUsedAt': instance.lastUsedAt,
  'clientHost': instance.clientHost,
};

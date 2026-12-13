// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_o_auth_client_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminOAuthClientDto _$AdminOAuthClientDtoFromJson(Map<String, dynamic> json) =>
    _AdminOAuthClientDto(
      id: json['id'] as String,
      clientId: json['clientId'] as String,
      name: json['name'] as String,
      redirectUris: (json['redirectUris'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      domainId: json['domainId'] as String,
      domainName: json['domainName'] as String,
      ownerId: json['ownerId'] as String,
      ownerDisplayName: json['ownerDisplayName'] as String,
      ownerEmail: json['ownerEmail'] as String,
      createdAt: json['createdAt'] as String,
      updatedAt: json['updatedAt'] as String,
      authorizedMembers: (json['authorizedMembers'] as num).toInt(),
    );

Map<String, dynamic> _$AdminOAuthClientDtoToJson(
  _AdminOAuthClientDto instance,
) => <String, dynamic>{
  'id': instance.id,
  'clientId': instance.clientId,
  'name': instance.name,
  'redirectUris': instance.redirectUris,
  'domainId': instance.domainId,
  'domainName': instance.domainName,
  'ownerId': instance.ownerId,
  'ownerDisplayName': instance.ownerDisplayName,
  'ownerEmail': instance.ownerEmail,
  'createdAt': instance.createdAt,
  'updatedAt': instance.updatedAt,
  'authorizedMembers': instance.authorizedMembers,
};

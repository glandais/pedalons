// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_client_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthClientDto _$OAuthClientDtoFromJson(Map<String, dynamic> json) =>
    _OAuthClientDto(
      id: json['id'] as String,
      clientId: json['clientId'] as String,
      name: json['name'] as String,
      redirectUris: (json['redirectUris'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
      createdAt: json['createdAt'] as String,
      updatedAt: json['updatedAt'] as String,
      authorizedMembers: (json['authorizedMembers'] as num).toInt(),
    );

Map<String, dynamic> _$OAuthClientDtoToJson(_OAuthClientDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'clientId': instance.clientId,
      'name': instance.name,
      'redirectUris': instance.redirectUris,
      'createdAt': instance.createdAt,
      'updatedAt': instance.updatedAt,
      'authorizedMembers': instance.authorizedMembers,
    };

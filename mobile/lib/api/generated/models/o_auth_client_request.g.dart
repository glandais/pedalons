// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_client_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthClientRequest _$OAuthClientRequestFromJson(Map<String, dynamic> json) =>
    _OAuthClientRequest(
      name: json['name'] as String,
      redirectUris: (json['redirectUris'] as List<dynamic>)
          .map((e) => e as String)
          .toList(),
    );

Map<String, dynamic> _$OAuthClientRequestToJson(_OAuthClientRequest instance) =>
    <String, dynamic>{
      'name': instance.name,
      'redirectUris': instance.redirectUris,
    };

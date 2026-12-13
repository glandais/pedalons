// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'o_auth_client_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_OAuthClientListResponse _$OAuthClientListResponseFromJson(
  Map<String, dynamic> json,
) => _OAuthClientListResponse(
  items: (json['items'] as List<dynamic>)
      .map((e) => OAuthClientDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  maxClients: (json['maxClients'] as num).toInt(),
  maxRedirectUris: (json['maxRedirectUris'] as num).toInt(),
  discoveryUrl: json['discoveryUrl'] as String,
);

Map<String, dynamic> _$OAuthClientListResponseToJson(
  _OAuthClientListResponse instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'maxClients': instance.maxClients,
  'maxRedirectUris': instance.maxRedirectUris,
  'discoveryUrl': instance.discoveryUrl,
};

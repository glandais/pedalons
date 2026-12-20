// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_unregistered_o_auth_client_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminUnregisteredOAuthClientListResponse
_$AdminUnregisteredOAuthClientListResponseFromJson(Map<String, dynamic> json) =>
    _AdminUnregisteredOAuthClientListResponse(
      items: (json['items'] as List<dynamic>)
          .map(
            (e) => AdminUnregisteredOAuthClientDto.fromJson(
              e as Map<String, dynamic>,
            ),
          )
          .toList(),
      total: (json['total'] as num).toInt(),
      page: (json['page'] as num).toInt(),
      size: (json['size'] as num).toInt(),
    );

Map<String, dynamic> _$AdminUnregisteredOAuthClientListResponseToJson(
  _AdminUnregisteredOAuthClientListResponse instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'total': instance.total,
  'page': instance.page,
  'size': instance.size,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'admin_o_auth_client_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_AdminOAuthClientListResponse _$AdminOAuthClientListResponseFromJson(
  Map<String, dynamic> json,
) => _AdminOAuthClientListResponse(
  items: (json['items'] as List<dynamic>)
      .map((e) => AdminOAuthClientDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  total: (json['total'] as num).toInt(),
  page: (json['page'] as num).toInt(),
  size: (json['size'] as num).toInt(),
);

Map<String, dynamic> _$AdminOAuthClientListResponseToJson(
  _AdminOAuthClientListResponse instance,
) => <String, dynamic>{
  'items': instance.items.map((e) => e.toJson()).toList(),
  'total': instance.total,
  'page': instance.page,
  'size': instance.size,
};

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'join_request_list_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_JoinRequestListResponse _$JoinRequestListResponseFromJson(
  Map<String, dynamic> json,
) => _JoinRequestListResponse(
  requests: (json['requests'] as List<dynamic>)
      .map((e) => TeamJoinRequestDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  total: (json['total'] as num).toInt(),
  page: (json['page'] as num).toInt(),
  size: (json['size'] as num).toInt(),
);

Map<String, dynamic> _$JoinRequestListResponseToJson(
  _JoinRequestListResponse instance,
) => <String, dynamic>{
  'requests': instance.requests.map((e) => e.toJson()).toList(),
  'total': instance.total,
  'page': instance.page,
  'size': instance.size,
};

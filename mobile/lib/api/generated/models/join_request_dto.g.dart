// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'join_request_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_JoinRequestDto _$JoinRequestDtoFromJson(Map<String, dynamic> json) =>
    _JoinRequestDto(
      status: json['status'] as String,
      createdAt: json['createdAt'] as String,
      retryAt: json['retryAt'] as String?,
    );

Map<String, dynamic> _$JoinRequestDtoToJson(_JoinRequestDto instance) =>
    <String, dynamic>{
      'status': instance.status,
      'createdAt': instance.createdAt,
      'retryAt': instance.retryAt,
    };

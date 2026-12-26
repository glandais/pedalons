// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_join_request_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamJoinRequestDto _$TeamJoinRequestDtoFromJson(Map<String, dynamic> json) =>
    _TeamJoinRequestDto(
      id: json['id'] as String,
      user: PublicUserDto.fromJson(json['user'] as Map<String, dynamic>),
      createdAt: json['createdAt'] as String,
      message: json['message'] as String?,
    );

Map<String, dynamic> _$TeamJoinRequestDtoToJson(_TeamJoinRequestDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'user': instance.user.toJson(),
      'createdAt': instance.createdAt,
      'message': instance.message,
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'push_reach_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_PushReachDto _$PushReachDtoFromJson(Map<String, dynamic> json) =>
    _PushReachDto(
      available: json['available'] as bool,
      total: (json['total'] as num).toInt(),
      reachable: (json['reachable'] as num?)?.toInt(),
    );

Map<String, dynamic> _$PushReachDtoToJson(_PushReachDto instance) =>
    <String, dynamic>{
      'available': instance.available,
      'total': instance.total,
      'reachable': instance.reachable,
    };

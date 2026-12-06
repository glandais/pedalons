// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_in_use_usage_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteInUseUsageDto _$RouteInUseUsageDtoFromJson(Map<String, dynamic> json) =>
    _RouteInUseUsageDto(
      type: json['type'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      deleted: json['deleted'] as bool,
      dateTime: json['dateTime'] as String,
      stageName: json['stageName'] as String?,
    );

Map<String, dynamic> _$RouteInUseUsageDtoToJson(_RouteInUseUsageDto instance) =>
    <String, dynamic>{
      'type': instance.type,
      'slug': instance.slug,
      'name': instance.name,
      'deleted': instance.deleted,
      'dateTime': instance.dateTime,
      'stageName': instance.stageName,
    };

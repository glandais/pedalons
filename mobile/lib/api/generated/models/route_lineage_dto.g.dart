// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_lineage_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteLineageDto _$RouteLineageDtoFromJson(Map<String, dynamic> json) =>
    _RouteLineageDto(
      id: json['id'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      sharedM: (json['sharedM'] as num).toDouble(),
    );

Map<String, dynamic> _$RouteLineageDtoToJson(_RouteLineageDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'slug': instance.slug,
      'name': instance.name,
      'sharedM': instance.sharedM,
    };

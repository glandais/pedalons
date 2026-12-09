// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'map_style_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MapStyleDto _$MapStyleDtoFromJson(Map<String, dynamic> json) => _MapStyleDto(
  id: json['id'] as String,
  label: json['label'] as String,
  group: json['group'] as String,
  url: json['url'] as String,
  hillshade: json['hillshade'] as String,
  darkVariant: json['darkVariant'] as String?,
  attribution: json['attribution'] as String?,
  darkHillshade: json['darkHillshade'] as String?,
  hillshadeBelow: json['hillshadeBelow'] as String?,
  labels: (json['labels'] as List<dynamic>?)
      ?.map((e) => MapStyleLabelsDto.fromJson(e as Map<String, dynamic>))
      .toList(),
);

Map<String, dynamic> _$MapStyleDtoToJson(_MapStyleDto instance) =>
    <String, dynamic>{
      'id': instance.id,
      'label': instance.label,
      'group': instance.group,
      'url': instance.url,
      'hillshade': instance.hillshade,
      'darkVariant': instance.darkVariant,
      'attribution': instance.attribution,
      'darkHillshade': instance.darkHillshade,
      'hillshadeBelow': instance.hillshadeBelow,
      'labels': instance.labels?.map((e) => e.toJson()).toList(),
    };

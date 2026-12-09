// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'map_style_labels_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MapStyleLabelsDto _$MapStyleLabelsDtoFromJson(Map<String, dynamic> json) =>
    _MapStyleLabelsDto(
      language: json['language'] as String,
      url: json['url'] as String,
      darkVariant: json['darkVariant'] as String?,
    );

Map<String, dynamic> _$MapStyleLabelsDtoToJson(_MapStyleLabelsDto instance) =>
    <String, dynamic>{
      'language': instance.language,
      'url': instance.url,
      'darkVariant': instance.darkVariant,
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'map_contours_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_MapContoursDto _$MapContoursDtoFromJson(Map<String, dynamic> json) =>
    _MapContoursDto(
      tileUrl: json['tileUrl'] as String,
      minZoom: (json['minZoom'] as num).toInt(),
      maxZoom: (json['maxZoom'] as num).toInt(),
      attribution: json['attribution'] as String,
    );

Map<String, dynamic> _$MapContoursDtoToJson(_MapContoursDto instance) =>
    <String, dynamic>{
      'tileUrl': instance.tileUrl,
      'minZoom': instance.minZoom,
      'maxZoom': instance.maxZoom,
      'attribution': instance.attribution,
    };

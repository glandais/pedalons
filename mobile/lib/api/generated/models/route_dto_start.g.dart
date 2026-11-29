// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_dto_start.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteDtoStart _$RouteDtoStartFromJson(Map<String, dynamic> json) =>
    _RouteDtoStart(
      type: RouteDtoStartTypeType.fromJson(json['type'] as String),
      coordinates: (json['coordinates'] as List<dynamic>)
          .map((e) => (e as num).toDouble())
          .toList(),
    );

Map<String, dynamic> _$RouteDtoStartToJson(_RouteDtoStart instance) =>
    <String, dynamic>{
      'type': instance.type.toJson(),
      'coordinates': instance.coordinates,
    };

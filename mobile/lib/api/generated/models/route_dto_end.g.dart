// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_dto_end.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteDtoEnd _$RouteDtoEndFromJson(Map<String, dynamic> json) => _RouteDtoEnd(
  type: RouteDtoEndTypeType.fromJson(json['type'] as String),
  coordinates: (json['coordinates'] as List<dynamic>)
      .map((e) => (e as num).toDouble())
      .toList(),
);

Map<String, dynamic> _$RouteDtoEndToJson(_RouteDtoEnd instance) =>
    <String, dynamic>{
      'type': instance.type.toJson(),
      'coordinates': instance.coordinates,
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_generator_catalog_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteGeneratorCatalogResponse _$RouteGeneratorCatalogResponseFromJson(
  Map<String, dynamic> json,
) => _RouteGeneratorCatalogResponse(
  type: json['type'] as String,
  distanceKm: (json['distanceKm'] as num).toInt(),
  routes: (json['routes'] as List<dynamic>)
      .map(
        (e) =>
            RouteGeneratorCatalogEntryDto.fromJson(e as Map<String, dynamic>),
      )
      .toList(),
  start: json['start'] == null
      ? null
      : GeoPoint.fromJson(json['start'] as Map<String, dynamic>),
  preparedAt: json['preparedAt'] as String?,
);

Map<String, dynamic> _$RouteGeneratorCatalogResponseToJson(
  _RouteGeneratorCatalogResponse instance,
) => <String, dynamic>{
  'type': instance.type,
  'distanceKm': instance.distanceKm,
  'routes': instance.routes.map((e) => e.toJson()).toList(),
  'start': instance.start?.toJson(),
  'preparedAt': instance.preparedAt,
};

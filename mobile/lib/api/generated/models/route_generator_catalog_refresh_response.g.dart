// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_generator_catalog_refresh_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteGeneratorCatalogRefreshResponse
_$RouteGeneratorCatalogRefreshResponseFromJson(Map<String, dynamic> json) =>
    _RouteGeneratorCatalogRefreshResponse(
      started: json['started'] as bool,
      items: (json['items'] as List<dynamic>)
          .map(
            (e) => RouteGeneratorCatalogRefreshItem.fromJson(
              e as Map<String, dynamic>,
            ),
          )
          .toList(),
      graphId: json['graphId'] as String?,
    );

Map<String, dynamic> _$RouteGeneratorCatalogRefreshResponseToJson(
  _RouteGeneratorCatalogRefreshResponse instance,
) => <String, dynamic>{
  'started': instance.started,
  'items': instance.items.map((e) => e.toJson()).toList(),
  'graphId': instance.graphId,
};

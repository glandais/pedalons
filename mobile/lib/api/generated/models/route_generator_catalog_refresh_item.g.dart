// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_generator_catalog_refresh_item.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteGeneratorCatalogRefreshItem _$RouteGeneratorCatalogRefreshItemFromJson(
  Map<String, dynamic> json,
) => _RouteGeneratorCatalogRefreshItem(
  teamId: json['teamId'] as String,
  teamSlug: json['teamSlug'] as String,
  outcome: json['outcome'] as String,
  types: (json['types'] as List<dynamic>)
      .map((e) => RouteGeneratorType.fromJson(e as String))
      .toList(),
  cells: (json['cells'] as num).toInt(),
);

Map<String, dynamic> _$RouteGeneratorCatalogRefreshItemToJson(
  _RouteGeneratorCatalogRefreshItem instance,
) => <String, dynamic>{
  'teamId': instance.teamId,
  'teamSlug': instance.teamSlug,
  'outcome': instance.outcome,
  'types': instance.types.map((e) => e.toJson()).toList(),
  'cells': instance.cells,
};

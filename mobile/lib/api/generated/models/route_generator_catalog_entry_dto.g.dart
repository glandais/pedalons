// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_generator_catalog_entry_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteGeneratorCatalogEntryDto _$RouteGeneratorCatalogEntryDtoFromJson(
  Map<String, dynamic> json,
) => _RouteGeneratorCatalogEntryDto(
  bearing: json['bearing'] as String,
  route: GeneratedRouteDto.fromJson(json['route'] as Map<String, dynamic>),
);

Map<String, dynamic> _$RouteGeneratorCatalogEntryDtoToJson(
  _RouteGeneratorCatalogEntryDto instance,
) => <String, dynamic>{
  'bearing': instance.bearing,
  'route': instance.route.toJson(),
};

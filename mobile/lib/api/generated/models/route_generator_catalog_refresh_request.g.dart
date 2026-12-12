// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_generator_catalog_refresh_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteGeneratorCatalogRefreshRequest
_$RouteGeneratorCatalogRefreshRequestFromJson(Map<String, dynamic> json) =>
    _RouteGeneratorCatalogRefreshRequest(
      dryRun: json['dryRun'] as bool,
      teamId: json['teamId'] as String?,
    );

Map<String, dynamic> _$RouteGeneratorCatalogRefreshRequestToJson(
  _RouteGeneratorCatalogRefreshRequest instance,
) => <String, dynamic>{'dryRun': instance.dryRun, 'teamId': instance.teamId};

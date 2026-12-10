// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_take_over_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteTakeOverRequest _$RouteTakeOverRequestFromJson(
  Map<String, dynamic> json,
) => _RouteTakeOverRequest(
  fromRouteSlug: json['fromRouteSlug'] as String,
  keptM: (json['keptM'] as num).toDouble(),
  variantSlugs: (json['variantSlugs'] as List<dynamic>)
      .map((e) => e as String)
      .toList(),
);

Map<String, dynamic> _$RouteTakeOverRequestToJson(
  _RouteTakeOverRequest instance,
) => <String, dynamic>{
  'fromRouteSlug': instance.fromRouteSlug,
  'keptM': instance.keptM,
  'variantSlugs': instance.variantSlugs,
};

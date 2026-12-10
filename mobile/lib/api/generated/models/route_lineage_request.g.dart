// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_lineage_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteLineageRequest _$RouteLineageRequestFromJson(Map<String, dynamic> json) =>
    _RouteLineageRequest(
      parentSlug: json['parentSlug'] as String,
      sharedM: (json['sharedM'] as num).toDouble(),
    );

Map<String, dynamic> _$RouteLineageRequestToJson(
  _RouteLineageRequest instance,
) => <String, dynamic>{
  'parentSlug': instance.parentSlug,
  'sharedM': instance.sharedM,
};

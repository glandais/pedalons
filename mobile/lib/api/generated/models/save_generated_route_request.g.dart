// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_generated_route_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_SaveGeneratedRouteRequest _$SaveGeneratedRouteRequestFromJson(
  Map<String, dynamic> json,
) => _SaveGeneratedRouteRequest(
  generation: RouteGeneratorRequest.fromJson(
    json['generation'] as Map<String, dynamic>,
  ),
  fingerprint: json['fingerprint'] as String,
  name: json['name'] as String,
  visibility: json['visibility'] as String?,
  surfaceType: json['surfaceType'] as String?,
);

Map<String, dynamic> _$SaveGeneratedRouteRequestToJson(
  _SaveGeneratedRouteRequest instance,
) => <String, dynamic>{
  'generation': instance.generation.toJson(),
  'fingerprint': instance.fingerprint,
  'name': instance.name,
  'visibility': instance.visibility,
  'surfaceType': instance.surfaceType,
};

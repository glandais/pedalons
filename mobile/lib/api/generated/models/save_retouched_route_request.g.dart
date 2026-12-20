// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'save_retouched_route_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_SaveRetouchedRouteRequest _$SaveRetouchedRouteRequestFromJson(
  Map<String, dynamic> json,
) => _SaveRetouchedRouteRequest(
  retouch: RouteRetouchRequest.fromJson(
    json['retouch'] as Map<String, dynamic>,
  ),
  fingerprint: json['fingerprint'] as String,
  name: json['name'] as String,
  visibility: json['visibility'] as String?,
  surfaceType: json['surfaceType'] as String?,
);

Map<String, dynamic> _$SaveRetouchedRouteRequestToJson(
  _SaveRetouchedRouteRequest instance,
) => <String, dynamic>{
  'retouch': instance.retouch.toJson(),
  'fingerprint': instance.fingerprint,
  'name': instance.name,
  'visibility': instance.visibility,
  'surfaceType': instance.surfaceType,
};

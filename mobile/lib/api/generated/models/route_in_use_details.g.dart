// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_in_use_details.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteInUseDetails _$RouteInUseDetailsFromJson(Map<String, dynamic> json) =>
    _RouteInUseDetails(
      type: json['type'] as String,
      rides: (json['rides'] as num).toInt(),
      trips: (json['trips'] as num).toInt(),
      stages: (json['stages'] as num).toInt(),
      usages: (json['usages'] as List<dynamic>)
          .map((e) => RouteInUseUsageDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      truncated: json['truncated'] as bool,
    );

Map<String, dynamic> _$RouteInUseDetailsToJson(_RouteInUseDetails instance) =>
    <String, dynamic>{
      'type': instance.type,
      'rides': instance.rides,
      'trips': instance.trips,
      'stages': instance.stages,
      'usages': instance.usages.map((e) => e.toJson()).toList(),
      'truncated': instance.truncated,
    };

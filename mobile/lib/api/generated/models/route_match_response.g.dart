// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_match_response.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteMatchResponse _$RouteMatchResponseFromJson(Map<String, dynamic> json) =>
    _RouteMatchResponse(
      tracks: (json['tracks'] as List<dynamic>)
          .map((e) => RouteMatchTrack.fromJson(e as Map<String, dynamic>))
          .toList(),
      elevationFallback: json['elevationFallback'] as bool,
    );

Map<String, dynamic> _$RouteMatchResponseToJson(_RouteMatchResponse instance) =>
    <String, dynamic>{
      'tracks': instance.tracks.map((e) => e.toJson()).toList(),
      'elevationFallback': instance.elevationFallback,
    };

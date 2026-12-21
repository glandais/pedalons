// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_match_track.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteMatchTrack _$RouteMatchTrackFromJson(Map<String, dynamic> json) =>
    _RouteMatchTrack(
      track: GpxImportTrack.fromJson(json['track'] as Map<String, dynamic>),
      flags: (json['flags'] as List<dynamic>)
          .map((e) => RouteMatchFlag.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$RouteMatchTrackToJson(_RouteMatchTrack instance) =>
    <String, dynamic>{
      'track': instance.track.toJson(),
      'flags': instance.flags.map((e) => e.toJson()).toList(),
    };

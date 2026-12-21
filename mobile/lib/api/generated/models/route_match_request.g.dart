// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_match_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteMatchRequest _$RouteMatchRequestFromJson(Map<String, dynamic> json) =>
    _RouteMatchRequest(
      profile: json['profile'] as String,
      lines: (json['lines'] as List<dynamic>).map((e) => e as String).toList(),
      teamSlug: json['teamSlug'] as String?,
    );

Map<String, dynamic> _$RouteMatchRequestToJson(_RouteMatchRequest instance) =>
    <String, dynamic>{
      'profile': instance.profile,
      'lines': instance.lines,
      'teamSlug': instance.teamSlug,
    };

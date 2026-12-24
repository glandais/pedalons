// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_template_group_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideTemplateGroupRequest _$RideTemplateGroupRequestFromJson(
  Map<String, dynamic> json,
) => _RideTemplateGroupRequest(
  name: json['name'] as String,
  id: json['id'] as String?,
  time: json['time'] as LocalTime?,
  averageSpeed: (json['averageSpeed'] as num?)?.toDouble(),
  maxParticipants: (json['maxParticipants'] as num?)?.toInt(),
  practice: json['practice'] as String?,
  routeSlug: json['routeSlug'] as String?,
  clearRoute: json['clearRoute'] as bool?,
  leaderId: json['leaderId'] as String?,
  clearLeader: json['clearLeader'] as bool?,
);

Map<String, dynamic> _$RideTemplateGroupRequestToJson(
  _RideTemplateGroupRequest instance,
) => <String, dynamic>{
  'name': instance.name,
  'id': instance.id,
  'time': instance.time,
  'averageSpeed': instance.averageSpeed,
  'maxParticipants': instance.maxParticipants,
  'practice': instance.practice,
  'routeSlug': instance.routeSlug,
  'clearRoute': instance.clearRoute,
  'leaderId': instance.leaderId,
  'clearLeader': instance.clearLeader,
};

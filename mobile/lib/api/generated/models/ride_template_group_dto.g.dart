// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_template_group_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideTemplateGroupDto _$RideTemplateGroupDtoFromJson(
  Map<String, dynamic> json,
) => _RideTemplateGroupDto(
  id: json['id'] as String,
  name: json['name'] as String,
  sortOrder: (json['sortOrder'] as num).toInt(),
  routeUnavailable: json['routeUnavailable'] as bool,
  leaderUnavailable: json['leaderUnavailable'] as bool,
  time: json['time'] as LocalTime?,
  averageSpeed: (json['averageSpeed'] as num?)?.toDouble(),
  maxParticipants: (json['maxParticipants'] as num?)?.toInt(),
  practice: json['practice'] as String?,
  routeSlug: json['routeSlug'] as String?,
  leader: json['leader'] == null
      ? null
      : PublicUserDto.fromJson(json['leader'] as Map<String, dynamic>),
);

Map<String, dynamic> _$RideTemplateGroupDtoToJson(
  _RideTemplateGroupDto instance,
) => <String, dynamic>{
  'id': instance.id,
  'name': instance.name,
  'sortOrder': instance.sortOrder,
  'routeUnavailable': instance.routeUnavailable,
  'leaderUnavailable': instance.leaderUnavailable,
  'time': instance.time,
  'averageSpeed': instance.averageSpeed,
  'maxParticipants': instance.maxParticipants,
  'practice': instance.practice,
  'routeSlug': instance.routeSlug,
  'leader': instance.leader?.toJson(),
};

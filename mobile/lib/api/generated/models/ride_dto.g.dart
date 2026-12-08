// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'ride_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RideDto _$RideDtoFromJson(Map<String, dynamic> json) => _RideDto(
  tags: (json['tags'] as List<dynamic>)
      .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
  id: json['id'] as String,
  slug: json['slug'] as String,
  name: json['name'] as String,
  media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
  dateTime: json['dateTime'] as String,
  timezone: json['timezone'] as String,
  endDateTime: json['endDateTime'] as String,
  status: json['status'] as String,
  version: (json['version'] as num).toInt(),
  finished: json['finished'] as bool,
  visibility: json['visibility'] as String,
  type: json['type'] as String,
  participantCount: (json['participantCount'] as num).toInt(),
  groupCount: (json['groupCount'] as num).toInt(),
  groups: (json['groups'] as List<dynamic>)
      .map((e) => RideGroupDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  groupSummaries: (json['groupSummaries'] as List<dynamic>)
      .map((e) => RideGroupSummaryDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  topParticipants: (json['topParticipants'] as List<dynamic>)
      .map((e) => PublicUserDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  permissions: ContentPermissionsDto.fromJson(
    json['permissions'] as Map<String, dynamic>,
  ),
  deleted: json['deleted'] as bool,
  registered: json['registered'] as bool,
  full: json['full'] as bool,
  publishAt: json['publishAt'] as String?,
  displayElevationGain: (json['displayElevationGain'] as num?)?.toDouble(),
  startPlace: json['startPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(json['startPlace'] as Map<String, dynamic>),
  endPlace: json['endPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(json['endPlace'] as Map<String, dynamic>),
  excerpt: json['excerpt'] as String?,
  createdAt: json['createdAt'] as String?,
  thumbnailDarkUrl: json['thumbnailDarkUrl'] as String?,
  thumbnailUrl: json['thumbnailUrl'] as String?,
  thumbnailExtent: json['thumbnailExtent'] == null
      ? null
      : TrackExtentDto.fromJson(
          json['thumbnailExtent'] as Map<String, dynamic>,
        ),
  distance: (json['distance'] as num?)?.toDouble(),
  elevationGain: (json['elevationGain'] as num?)?.toDouble(),
  registeredGroupId: json['registeredGroupId'] as String?,
  registeredGroup: json['registeredGroup'] == null
      ? null
      : RideGroupDto.fromJson(json['registeredGroup'] as Map<String, dynamic>),
  surfaceType: json['surfaceType'] as String?,
  maxParticipants: (json['maxParticipants'] as num?)?.toInt(),
  commentCount: (json['commentCount'] as num?)?.toInt(),
  displayDistance: (json['displayDistance'] as num?)?.toDouble(),
  weather: json['weather'] == null
      ? null
      : RideWeatherSummaryDto.fromJson(json['weather'] as Map<String, dynamic>),
  templateId: json['templateId'] as String?,
  thumbnailLightUrl: json['thumbnailLightUrl'] as String?,
);

Map<String, dynamic> _$RideDtoToJson(_RideDto instance) => <String, dynamic>{
  'tags': instance.tags.map((e) => e.toJson()).toList(),
  'team': instance.team.toJson(),
  'id': instance.id,
  'slug': instance.slug,
  'name': instance.name,
  'media': instance.media.toJson(),
  'dateTime': instance.dateTime,
  'timezone': instance.timezone,
  'endDateTime': instance.endDateTime,
  'status': instance.status,
  'version': instance.version,
  'finished': instance.finished,
  'visibility': instance.visibility,
  'type': instance.type,
  'participantCount': instance.participantCount,
  'groupCount': instance.groupCount,
  'groups': instance.groups.map((e) => e.toJson()).toList(),
  'groupSummaries': instance.groupSummaries.map((e) => e.toJson()).toList(),
  'topParticipants': instance.topParticipants.map((e) => e.toJson()).toList(),
  'permissions': instance.permissions.toJson(),
  'deleted': instance.deleted,
  'registered': instance.registered,
  'full': instance.full,
  'publishAt': instance.publishAt,
  'displayElevationGain': instance.displayElevationGain,
  'startPlace': instance.startPlace?.toJson(),
  'endPlace': instance.endPlace?.toJson(),
  'excerpt': instance.excerpt,
  'createdAt': instance.createdAt,
  'thumbnailDarkUrl': instance.thumbnailDarkUrl,
  'thumbnailUrl': instance.thumbnailUrl,
  'thumbnailExtent': instance.thumbnailExtent?.toJson(),
  'distance': instance.distance,
  'elevationGain': instance.elevationGain,
  'registeredGroupId': instance.registeredGroupId,
  'registeredGroup': instance.registeredGroup?.toJson(),
  'surfaceType': instance.surfaceType,
  'maxParticipants': instance.maxParticipants,
  'commentCount': instance.commentCount,
  'displayDistance': instance.displayDistance,
  'weather': instance.weather?.toJson(),
  'templateId': instance.templateId,
  'thumbnailLightUrl': instance.thumbnailLightUrl,
};

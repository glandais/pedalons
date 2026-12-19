// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'trip_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TripDto _$TripDtoFromJson(Map<String, dynamic> json) => _TripDto(
  version: (json['version'] as num).toInt(),
  team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
  id: json['id'] as String,
  slug: json['slug'] as String,
  name: json['name'] as String,
  media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
  tags: (json['tags'] as List<dynamic>)
      .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  dateTime: json['dateTime'] as String,
  timezone: json['timezone'] as String,
  registered: json['registered'] as bool,
  endDateTime: json['endDateTime'] as String,
  status: json['status'] as String,
  type: json['type'] as String,
  finished: json['finished'] as bool,
  visibility: json['visibility'] as String,
  participants: (json['participants'] as List<dynamic>)
      .map((e) => PublicUserDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  stages: (json['stages'] as List<dynamic>)
      .map((e) => TripStageDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  updatedAt: json['updatedAt'] as String,
  permissions: ContentPermissionsDto.fromJson(
    json['permissions'] as Map<String, dynamic>,
  ),
  participantCount: (json['participantCount'] as num).toInt(),
  deleted: json['deleted'] as bool,
  stageCount: (json['stageCount'] as num).toInt(),
  routeSlug: json['routeSlug'] as String?,
  createdAt: json['createdAt'] as String?,
  publishAt: json['publishAt'] as String?,
  thumbnailLightUrl: json['thumbnailLightUrl'] as String?,
  thumbnailDarkUrl: json['thumbnailDarkUrl'] as String?,
  thumbnailUrl: json['thumbnailUrl'] as String?,
  thumbnailExtent: json['thumbnailExtent'] == null
      ? null
      : TrackExtentDto.fromJson(
          json['thumbnailExtent'] as Map<String, dynamic>,
        ),
  totalElevationGain: (json['totalElevationGain'] as num?)?.toDouble(),
  endDate: json['endDate'] as String?,
  commentCount: (json['commentCount'] as num?)?.toInt(),
  excerpt: json['excerpt'] as String?,
  weather: json['weather'] == null
      ? null
      : RideWeatherSummaryDto.fromJson(json['weather'] as Map<String, dynamic>),
  totalDistance: (json['totalDistance'] as num?)?.toDouble(),
);

Map<String, dynamic> _$TripDtoToJson(_TripDto instance) => <String, dynamic>{
  'version': instance.version,
  'team': instance.team.toJson(),
  'id': instance.id,
  'slug': instance.slug,
  'name': instance.name,
  'media': instance.media.toJson(),
  'tags': instance.tags.map((e) => e.toJson()).toList(),
  'dateTime': instance.dateTime,
  'timezone': instance.timezone,
  'registered': instance.registered,
  'endDateTime': instance.endDateTime,
  'status': instance.status,
  'type': instance.type,
  'finished': instance.finished,
  'visibility': instance.visibility,
  'participants': instance.participants.map((e) => e.toJson()).toList(),
  'stages': instance.stages.map((e) => e.toJson()).toList(),
  'updatedAt': instance.updatedAt,
  'permissions': instance.permissions.toJson(),
  'participantCount': instance.participantCount,
  'deleted': instance.deleted,
  'stageCount': instance.stageCount,
  'routeSlug': instance.routeSlug,
  'createdAt': instance.createdAt,
  'publishAt': instance.publishAt,
  'thumbnailLightUrl': instance.thumbnailLightUrl,
  'thumbnailDarkUrl': instance.thumbnailDarkUrl,
  'thumbnailUrl': instance.thumbnailUrl,
  'thumbnailExtent': instance.thumbnailExtent?.toJson(),
  'totalElevationGain': instance.totalElevationGain,
  'endDate': instance.endDate,
  'commentCount': instance.commentCount,
  'excerpt': instance.excerpt,
  'weather': instance.weather?.toJson(),
  'totalDistance': instance.totalDistance,
};

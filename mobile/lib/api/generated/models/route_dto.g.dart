// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'route_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_RouteDto _$RouteDtoFromJson(Map<String, dynamic> json) => _RouteDto(
  id: json['id'] as String,
  slug: json['slug'] as String,
  team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
  name: json['name'] as String,
  media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
  distance: (json['distance'] as num).toDouble(),
  elevationGain: (json['elevationGain'] as num).toDouble(),
  elevationLoss: (json['elevationLoss'] as num).toDouble(),
  elevationState: json['elevationState'] as String,
  surfaceType: json['surfaceType'] as String,
  visibility: json['visibility'] as String,
  createdAt: json['createdAt'] as String,
  updatedAt: json['updatedAt'] as String,
  deleted: json['deleted'] as bool,
  tags: (json['tags'] as List<dynamic>)
      .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  permissions: ContentPermissionsDto.fromJson(
    json['permissions'] as Map<String, dynamic>,
  ),
  excerpt: json['excerpt'] as String?,
  thumbnailUrl: json['thumbnailUrl'] as String?,
  thumbnailExtent: json['thumbnailExtent'] == null
      ? null
      : TrackExtentDto.fromJson(
          json['thumbnailExtent'] as Map<String, dynamic>,
        ),
  commentCount: (json['commentCount'] as num?)?.toInt(),
  gpsSyncStatuses: (json['gpsSyncStatuses'] as List<dynamic>?)
      ?.map((e) => RouteGpsSyncStatusDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  start: json['start'] == null
      ? null
      : RouteDtoStart.fromJson(json['start'] as Map<String, dynamic>),
  end: json['end'] == null
      ? null
      : RouteDtoEnd.fromJson(json['end'] as Map<String, dynamic>),
  windDirection: json['windDirection'] as String?,
  lastUsedAt: json['lastUsedAt'] as String?,
  derivedFrom: json['derivedFrom'] == null
      ? null
      : RouteLineageDto.fromJson(json['derivedFrom'] as Map<String, dynamic>),
  createdForRideId: json['createdForRideId'] as String?,
  createdForTripId: json['createdForTripId'] as String?,
);

Map<String, dynamic> _$RouteDtoToJson(_RouteDto instance) => <String, dynamic>{
  'id': instance.id,
  'slug': instance.slug,
  'team': instance.team.toJson(),
  'name': instance.name,
  'media': instance.media.toJson(),
  'distance': instance.distance,
  'elevationGain': instance.elevationGain,
  'elevationLoss': instance.elevationLoss,
  'elevationState': instance.elevationState,
  'surfaceType': instance.surfaceType,
  'visibility': instance.visibility,
  'createdAt': instance.createdAt,
  'updatedAt': instance.updatedAt,
  'deleted': instance.deleted,
  'tags': instance.tags.map((e) => e.toJson()).toList(),
  'permissions': instance.permissions.toJson(),
  'excerpt': instance.excerpt,
  'thumbnailUrl': instance.thumbnailUrl,
  'thumbnailExtent': instance.thumbnailExtent?.toJson(),
  'commentCount': instance.commentCount,
  'gpsSyncStatuses': instance.gpsSyncStatuses?.map((e) => e.toJson()).toList(),
  'start': instance.start?.toJson(),
  'end': instance.end?.toJson(),
  'windDirection': instance.windDirection,
  'lastUsedAt': instance.lastUsedAt,
  'derivedFrom': instance.derivedFrom?.toJson(),
  'createdForRideId': instance.createdForRideId,
  'createdForTripId': instance.createdForTripId,
};

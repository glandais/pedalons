// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'publication_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

PublicationDtoRide _$PublicationDtoRideFromJson(
  Map<String, dynamic> json,
) => PublicationDtoRide(
  tags: (json['tags'] as List<dynamic>)
      .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
      .toList(),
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
  team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
  updatedAt: json['updatedAt'] as String,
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
  createdAt: json['createdAt'] as String?,
  displayElevationGain: (json['displayElevationGain'] as num?)?.toDouble(),
  startPlace: json['startPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(json['startPlace'] as Map<String, dynamic>),
  endPlace: json['endPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(json['endPlace'] as Map<String, dynamic>),
  excerpt: json['excerpt'] as String?,
  publishAt: json['publishAt'] as String?,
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
  $type: json['type'] as String?,
);

Map<String, dynamic> _$PublicationDtoRideToJson(
  PublicationDtoRide instance,
) => <String, dynamic>{
  'tags': instance.tags.map((e) => e.toJson()).toList(),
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
  'team': instance.team.toJson(),
  'updatedAt': instance.updatedAt,
  'participantCount': instance.participantCount,
  'groupCount': instance.groupCount,
  'groups': instance.groups.map((e) => e.toJson()).toList(),
  'groupSummaries': instance.groupSummaries.map((e) => e.toJson()).toList(),
  'topParticipants': instance.topParticipants.map((e) => e.toJson()).toList(),
  'permissions': instance.permissions.toJson(),
  'deleted': instance.deleted,
  'registered': instance.registered,
  'full': instance.full,
  'createdAt': instance.createdAt,
  'displayElevationGain': instance.displayElevationGain,
  'startPlace': instance.startPlace?.toJson(),
  'endPlace': instance.endPlace?.toJson(),
  'excerpt': instance.excerpt,
  'publishAt': instance.publishAt,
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
  'type': instance.$type,
};

PublicationDtoPost _$PublicationDtoPostFromJson(Map<String, dynamic> json) =>
    PublicationDtoPost(
      team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
      id: json['id'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
      dateTime: json['dateTime'] as String,
      timezone: json['timezone'] as String,
      status: json['status'] as String,
      visibility: json['visibility'] as String,
      updatedAt: json['updatedAt'] as String,
      deleted: json['deleted'] as bool,
      signedAsTeam: json['signedAsTeam'] as bool,
      tags: (json['tags'] as List<dynamic>)
          .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      permissions: ContentPermissionsDto.fromJson(
        json['permissions'] as Map<String, dynamic>,
      ),
      excerpt: json['excerpt'] as String?,
      thumbnailUrl: json['thumbnailUrl'] as String?,
      publishAt: json['publishAt'] as String?,
      createdAt: json['createdAt'] as String?,
      commentCount: (json['commentCount'] as num?)?.toInt(),
      createdBy: json['createdBy'] == null
          ? null
          : PublicUserDto.fromJson(json['createdBy'] as Map<String, dynamic>),
      $type: json['type'] as String?,
    );

Map<String, dynamic> _$PublicationDtoPostToJson(PublicationDtoPost instance) =>
    <String, dynamic>{
      'team': instance.team.toJson(),
      'id': instance.id,
      'slug': instance.slug,
      'name': instance.name,
      'media': instance.media.toJson(),
      'dateTime': instance.dateTime,
      'timezone': instance.timezone,
      'status': instance.status,
      'visibility': instance.visibility,
      'updatedAt': instance.updatedAt,
      'deleted': instance.deleted,
      'signedAsTeam': instance.signedAsTeam,
      'tags': instance.tags.map((e) => e.toJson()).toList(),
      'permissions': instance.permissions.toJson(),
      'excerpt': instance.excerpt,
      'thumbnailUrl': instance.thumbnailUrl,
      'publishAt': instance.publishAt,
      'createdAt': instance.createdAt,
      'commentCount': instance.commentCount,
      'createdBy': instance.createdBy?.toJson(),
      'type': instance.$type,
    };

PublicationDtoTrip _$PublicationDtoTripFromJson(Map<String, dynamic> json) =>
    PublicationDtoTrip(
      updatedAt: json['updatedAt'] as String,
      id: json['id'] as String,
      slug: json['slug'] as String,
      name: json['name'] as String,
      media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
      version: (json['version'] as num).toInt(),
      dateTime: json['dateTime'] as String,
      timezone: json['timezone'] as String,
      endDateTime: json['endDateTime'] as String,
      status: json['status'] as String,
      team: TeamPublicationDto.fromJson(json['team'] as Map<String, dynamic>),
      finished: json['finished'] as bool,
      visibility: json['visibility'] as String,
      deleted: json['deleted'] as bool,
      participantCount: (json['participantCount'] as num).toInt(),
      stageCount: (json['stageCount'] as num).toInt(),
      tags: (json['tags'] as List<dynamic>)
          .map((e) => TagDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      stages: (json['stages'] as List<dynamic>)
          .map((e) => TripStageDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      registered: json['registered'] as bool,
      participants: (json['participants'] as List<dynamic>)
          .map((e) => PublicUserDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      permissions: ContentPermissionsDto.fromJson(
        json['permissions'] as Map<String, dynamic>,
      ),
      totalDistance: (json['totalDistance'] as num?)?.toDouble(),
      routeSlug: json['routeSlug'] as String?,
      createdAt: json['createdAt'] as String?,
      thumbnailLightUrl: json['thumbnailLightUrl'] as String?,
      thumbnailDarkUrl: json['thumbnailDarkUrl'] as String?,
      thumbnailUrl: json['thumbnailUrl'] as String?,
      thumbnailExtent: json['thumbnailExtent'] == null
          ? null
          : TrackExtentDto.fromJson(
              json['thumbnailExtent'] as Map<String, dynamic>,
            ),
      totalElevationGain: (json['totalElevationGain'] as num?)?.toDouble(),
      publishAt: json['publishAt'] as String?,
      commentCount: (json['commentCount'] as num?)?.toInt(),
      endDate: json['endDate'] as String?,
      weather: json['weather'] == null
          ? null
          : RideWeatherSummaryDto.fromJson(
              json['weather'] as Map<String, dynamic>,
            ),
      excerpt: json['excerpt'] as String?,
      $type: json['type'] as String?,
    );

Map<String, dynamic> _$PublicationDtoTripToJson(PublicationDtoTrip instance) =>
    <String, dynamic>{
      'updatedAt': instance.updatedAt,
      'id': instance.id,
      'slug': instance.slug,
      'name': instance.name,
      'media': instance.media.toJson(),
      'version': instance.version,
      'dateTime': instance.dateTime,
      'timezone': instance.timezone,
      'endDateTime': instance.endDateTime,
      'status': instance.status,
      'team': instance.team.toJson(),
      'finished': instance.finished,
      'visibility': instance.visibility,
      'deleted': instance.deleted,
      'participantCount': instance.participantCount,
      'stageCount': instance.stageCount,
      'tags': instance.tags.map((e) => e.toJson()).toList(),
      'stages': instance.stages.map((e) => e.toJson()).toList(),
      'registered': instance.registered,
      'participants': instance.participants.map((e) => e.toJson()).toList(),
      'permissions': instance.permissions.toJson(),
      'totalDistance': instance.totalDistance,
      'routeSlug': instance.routeSlug,
      'createdAt': instance.createdAt,
      'thumbnailLightUrl': instance.thumbnailLightUrl,
      'thumbnailDarkUrl': instance.thumbnailDarkUrl,
      'thumbnailUrl': instance.thumbnailUrl,
      'thumbnailExtent': instance.thumbnailExtent?.toJson(),
      'totalElevationGain': instance.totalElevationGain,
      'publishAt': instance.publishAt,
      'commentCount': instance.commentCount,
      'endDate': instance.endDate,
      'weather': instance.weather?.toJson(),
      'excerpt': instance.excerpt,
      'type': instance.$type,
    };

// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_request.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamRequest _$TeamRequestFromJson(Map<String, dynamic> json) => _TeamRequest(
  name: json['name'] as String,
  media: MediaDto.fromJson(json['media'] as Map<String, dynamic>),
  visibility: json['visibility'] as String,
  enableTrips: json['enableTrips'] as bool,
  enableAds: json['enableAds'] as bool,
  enablePosts: json['enablePosts'] as bool,
  enableRides: json['enableRides'] as bool,
  enableRoutes: json['enableRoutes'] as bool,
  enableMemberDirectory: json['enableMemberDirectory'] as bool,
  postsAsTeamByDefault: json['postsAsTeamByDefault'] as bool?,
  geometry: json['geometry'] == null
      ? null
      : TeamRequestGeometry.fromJson(json['geometry'] as Map<String, dynamic>),
  timezone: json['timezone'] as String?,
  joinable: json['joinable'] as bool?,
  defaultStartPlaceId: json['defaultStartPlaceId'] as String?,
  defaultEndPlaceId: json['defaultEndPlaceId'] as String?,
  enableGroupCapacity: json['enableGroupCapacity'] as bool?,
  enableGroupLeader: json['enableGroupLeader'] as bool?,
  meetingPlace: json['meetingPlace'] == null
      ? null
      : TeamMeetingPlaceRequest.fromJson(
          json['meetingPlace'] as Map<String, dynamic>,
        ),
  enableRideStories: json['enableRideStories'] as bool?,
  enableRollCall: json['enableRollCall'] as bool?,
);

Map<String, dynamic> _$TeamRequestToJson(_TeamRequest instance) =>
    <String, dynamic>{
      'name': instance.name,
      'media': instance.media.toJson(),
      'visibility': instance.visibility,
      'enableTrips': instance.enableTrips,
      'enableAds': instance.enableAds,
      'enablePosts': instance.enablePosts,
      'enableRides': instance.enableRides,
      'enableRoutes': instance.enableRoutes,
      'enableMemberDirectory': instance.enableMemberDirectory,
      'postsAsTeamByDefault': instance.postsAsTeamByDefault,
      'geometry': instance.geometry?.toJson(),
      'timezone': instance.timezone,
      'joinable': instance.joinable,
      'defaultStartPlaceId': instance.defaultStartPlaceId,
      'defaultEndPlaceId': instance.defaultEndPlaceId,
      'enableGroupCapacity': instance.enableGroupCapacity,
      'enableGroupLeader': instance.enableGroupLeader,
      'meetingPlace': instance.meetingPlace?.toJson(),
      'enableRideStories': instance.enableRideStories,
      'enableRollCall': instance.enableRollCall,
    };

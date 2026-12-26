// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_detail_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamDetailDto _$TeamDetailDtoFromJson(
  Map<String, dynamic> json,
) => _TeamDetailDto(
  enableGroupCapacity: json['enableGroupCapacity'] as bool,
  name: json['name'] as String,
  slug: json['slug'] as String,
  about: MediaDto.fromJson(json['about'] as Map<String, dynamic>),
  tier: json['tier'] as String,
  defaultContentVisibility: json['defaultContentVisibility'] as String,
  allowedContentVisibilities: ContentVisibilitiesDto.fromJson(
    json['allowedContentVisibilities'] as Map<String, dynamic>,
  ),
  visibility: json['visibility'] as String,
  enableTrips: json['enableTrips'] as bool,
  enableAds: json['enableAds'] as bool,
  enablePosts: json['enablePosts'] as bool,
  enableRides: json['enableRides'] as bool,
  enableRoutes: json['enableRoutes'] as bool,
  enableMemberDirectory: json['enableMemberDirectory'] as bool,
  id: json['id'] as String,
  enableGroupLeader: json['enableGroupLeader'] as bool,
  enableRideStories: json['enableRideStories'] as bool,
  messagingEnabled: json['messagingEnabled'] as bool,
  enableRollCall: json['enableRollCall'] as bool,
  postsAsTeamByDefault: json['postsAsTeamByDefault'] as bool,
  timezone: json['timezone'] as String,
  joinable: json['joinable'] as bool,
  createdAt: json['createdAt'] as String,
  permissions: TeamPermissionsDto.fromJson(
    json['permissions'] as Map<String, dynamic>,
  ),
  memberCount: (json['memberCount'] as num).toInt(),
  upcomingRideCount: (json['upcomingRideCount'] as num).toInt(),
  routeCount: (json['routeCount'] as num).toInt(),
  recentPostCount: (json['recentPostCount'] as num).toInt(),
  upcomingTripCount: (json['upcomingTripCount'] as num).toInt(),
  memberCountByRole: json['memberCountByRole'] == null
      ? null
      : MemberCountByRoleDto.fromJson(
          json['memberCountByRole'] as Map<String, dynamic>,
        ),
  role: json['role'] as String?,
  enableRoutePlanner: json['enableRoutePlanner'] as bool?,
  addMemberAllowed: json['addMemberAllowed'] as bool?,
  geometry: json['geometry'] == null
      ? null
      : TeamDetailDtoGeometry.fromJson(
          json['geometry'] as Map<String, dynamic>,
        ),
  visibilityEditable: json['visibilityEditable'] as bool?,
  pages: (json['pages'] as List<dynamic>?)
      ?.map((e) => TeamPageSummaryDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  logoUrl: json['logoUrl'] as String?,
  publicContentAllowed: json['publicContentAllowed'] as bool?,
  excerpt: json['excerpt'] as String?,
  memberLimit: (json['memberLimit'] as num?)?.toInt(),
  plannerQuota: json['plannerQuota'] == null
      ? null
      : PlannerQuotaDto.fromJson(json['plannerQuota'] as Map<String, dynamic>),
  defaultStartPlace: json['defaultStartPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(
          json['defaultStartPlace'] as Map<String, dynamic>,
        ),
  defaultEndPlace: json['defaultEndPlace'] == null
      ? null
      : PlaceDetailDto.fromJson(
          json['defaultEndPlace'] as Map<String, dynamic>,
        ),
  joinRequest: json['joinRequest'] == null
      ? null
      : JoinRequestDto.fromJson(json['joinRequest'] as Map<String, dynamic>),
);

Map<String, dynamic> _$TeamDetailDtoToJson(
  _TeamDetailDto instance,
) => <String, dynamic>{
  'enableGroupCapacity': instance.enableGroupCapacity,
  'name': instance.name,
  'slug': instance.slug,
  'about': instance.about.toJson(),
  'tier': instance.tier,
  'defaultContentVisibility': instance.defaultContentVisibility,
  'allowedContentVisibilities': instance.allowedContentVisibilities.toJson(),
  'visibility': instance.visibility,
  'enableTrips': instance.enableTrips,
  'enableAds': instance.enableAds,
  'enablePosts': instance.enablePosts,
  'enableRides': instance.enableRides,
  'enableRoutes': instance.enableRoutes,
  'enableMemberDirectory': instance.enableMemberDirectory,
  'id': instance.id,
  'enableGroupLeader': instance.enableGroupLeader,
  'enableRideStories': instance.enableRideStories,
  'messagingEnabled': instance.messagingEnabled,
  'enableRollCall': instance.enableRollCall,
  'postsAsTeamByDefault': instance.postsAsTeamByDefault,
  'timezone': instance.timezone,
  'joinable': instance.joinable,
  'createdAt': instance.createdAt,
  'permissions': instance.permissions.toJson(),
  'memberCount': instance.memberCount,
  'upcomingRideCount': instance.upcomingRideCount,
  'routeCount': instance.routeCount,
  'recentPostCount': instance.recentPostCount,
  'upcomingTripCount': instance.upcomingTripCount,
  'memberCountByRole': instance.memberCountByRole?.toJson(),
  'role': instance.role,
  'enableRoutePlanner': instance.enableRoutePlanner,
  'addMemberAllowed': instance.addMemberAllowed,
  'geometry': instance.geometry?.toJson(),
  'visibilityEditable': instance.visibilityEditable,
  'pages': instance.pages?.map((e) => e.toJson()).toList(),
  'logoUrl': instance.logoUrl,
  'publicContentAllowed': instance.publicContentAllowed,
  'excerpt': instance.excerpt,
  'memberLimit': instance.memberLimit,
  'plannerQuota': instance.plannerQuota?.toJson(),
  'defaultStartPlace': instance.defaultStartPlace?.toJson(),
  'defaultEndPlace': instance.defaultEndPlace?.toJson(),
  'joinRequest': instance.joinRequest?.toJson(),
};

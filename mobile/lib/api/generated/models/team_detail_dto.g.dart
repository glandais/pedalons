// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_detail_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamDetailDto _$TeamDetailDtoFromJson(
  Map<String, dynamic> json,
) => _TeamDetailDto(
  tier: json['tier'] as String,
  name: json['name'] as String,
  slug: json['slug'] as String,
  about: MediaDto.fromJson(json['about'] as Map<String, dynamic>),
  enableGroupCapacity: json['enableGroupCapacity'] as bool,
  visibility: json['visibility'] as String,
  enableTrips: json['enableTrips'] as bool,
  enableAds: json['enableAds'] as bool,
  enablePosts: json['enablePosts'] as bool,
  enableRides: json['enableRides'] as bool,
  enableRoutes: json['enableRoutes'] as bool,
  enableMemberDirectory: json['enableMemberDirectory'] as bool,
  id: json['id'] as String,
  enableGroupLeader: json['enableGroupLeader'] as bool,
  postsAsTeamByDefault: json['postsAsTeamByDefault'] as bool,
  joinable: json['joinable'] as bool,
  memberCount: (json['memberCount'] as num).toInt(),
  upcomingRideCount: (json['upcomingRideCount'] as num).toInt(),
  routeCount: (json['routeCount'] as num).toInt(),
  upcomingTripCount: (json['upcomingTripCount'] as num).toInt(),
  recentPostCount: (json['recentPostCount'] as num).toInt(),
  permissions: TeamPermissionsDto.fromJson(
    json['permissions'] as Map<String, dynamic>,
  ),
  createdAt: json['createdAt'] as String,
  timezone: json['timezone'] as String,
  allowedContentVisibilities: ContentVisibilitiesDto.fromJson(
    json['allowedContentVisibilities'] as Map<String, dynamic>,
  ),
  defaultContentVisibility: json['defaultContentVisibility'] as String,
  pages: (json['pages'] as List<dynamic>?)
      ?.map((e) => TeamPageSummaryDto.fromJson(e as Map<String, dynamic>))
      .toList(),
  role: json['role'] as String?,
  excerpt: json['excerpt'] as String?,
  visibilityEditable: json['visibilityEditable'] as bool?,
  geometry: json['geometry'] == null
      ? null
      : TeamDetailDtoGeometry.fromJson(
          json['geometry'] as Map<String, dynamic>,
        ),
  logoUrl: json['logoUrl'] as String?,
  addMemberAllowed: json['addMemberAllowed'] as bool?,
  enableRoutePlanner: json['enableRoutePlanner'] as bool?,
  publicContentAllowed: json['publicContentAllowed'] as bool?,
  joinRequest: json['joinRequest'] == null
      ? null
      : JoinRequestDto.fromJson(json['joinRequest'] as Map<String, dynamic>),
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
  memberCountByRole: json['memberCountByRole'] == null
      ? null
      : MemberCountByRoleDto.fromJson(
          json['memberCountByRole'] as Map<String, dynamic>,
        ),
);

Map<String, dynamic> _$TeamDetailDtoToJson(
  _TeamDetailDto instance,
) => <String, dynamic>{
  'tier': instance.tier,
  'name': instance.name,
  'slug': instance.slug,
  'about': instance.about.toJson(),
  'enableGroupCapacity': instance.enableGroupCapacity,
  'visibility': instance.visibility,
  'enableTrips': instance.enableTrips,
  'enableAds': instance.enableAds,
  'enablePosts': instance.enablePosts,
  'enableRides': instance.enableRides,
  'enableRoutes': instance.enableRoutes,
  'enableMemberDirectory': instance.enableMemberDirectory,
  'id': instance.id,
  'enableGroupLeader': instance.enableGroupLeader,
  'postsAsTeamByDefault': instance.postsAsTeamByDefault,
  'joinable': instance.joinable,
  'memberCount': instance.memberCount,
  'upcomingRideCount': instance.upcomingRideCount,
  'routeCount': instance.routeCount,
  'upcomingTripCount': instance.upcomingTripCount,
  'recentPostCount': instance.recentPostCount,
  'permissions': instance.permissions.toJson(),
  'createdAt': instance.createdAt,
  'timezone': instance.timezone,
  'allowedContentVisibilities': instance.allowedContentVisibilities.toJson(),
  'defaultContentVisibility': instance.defaultContentVisibility,
  'pages': instance.pages?.map((e) => e.toJson()).toList(),
  'role': instance.role,
  'excerpt': instance.excerpt,
  'visibilityEditable': instance.visibilityEditable,
  'geometry': instance.geometry?.toJson(),
  'logoUrl': instance.logoUrl,
  'addMemberAllowed': instance.addMemberAllowed,
  'enableRoutePlanner': instance.enableRoutePlanner,
  'publicContentAllowed': instance.publicContentAllowed,
  'joinRequest': instance.joinRequest?.toJson(),
  'memberLimit': instance.memberLimit,
  'plannerQuota': instance.plannerQuota?.toJson(),
  'defaultStartPlace': instance.defaultStartPlace?.toJson(),
  'defaultEndPlace': instance.defaultEndPlace?.toJson(),
  'memberCountByRole': instance.memberCountByRole?.toJson(),
};

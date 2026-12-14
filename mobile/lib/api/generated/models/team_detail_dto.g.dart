// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_detail_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamDetailDto _$TeamDetailDtoFromJson(Map<String, dynamic> json) =>
    _TeamDetailDto(
      defaultContentVisibility: json['defaultContentVisibility'] as String,
      name: json['name'] as String,
      slug: json['slug'] as String,
      about: MediaDto.fromJson(json['about'] as Map<String, dynamic>),
      enableMemberDirectory: json['enableMemberDirectory'] as bool,
      visibility: json['visibility'] as String,
      enableTrips: json['enableTrips'] as bool,
      enableAds: json['enableAds'] as bool,
      enablePosts: json['enablePosts'] as bool,
      enableRides: json['enableRides'] as bool,
      enableRoutes: json['enableRoutes'] as bool,
      id: json['id'] as String,
      enableGroupCapacity: json['enableGroupCapacity'] as bool,
      enableGroupLeader: json['enableGroupLeader'] as bool,
      postsAsTeamByDefault: json['postsAsTeamByDefault'] as bool,
      joinable: json['joinable'] as bool,
      recentPostCount: (json['recentPostCount'] as num).toInt(),
      memberCount: (json['memberCount'] as num).toInt(),
      upcomingRideCount: (json['upcomingRideCount'] as num).toInt(),
      routeCount: (json['routeCount'] as num).toInt(),
      upcomingTripCount: (json['upcomingTripCount'] as num).toInt(),
      timezone: json['timezone'] as String,
      allowedContentVisibilities: ContentVisibilitiesDto.fromJson(
        json['allowedContentVisibilities'] as Map<String, dynamic>,
      ),
      tier: json['tier'] as String,
      createdAt: json['createdAt'] as String,
      permissions: TeamPermissionsDto.fromJson(
        json['permissions'] as Map<String, dynamic>,
      ),
      memberCountByRole: json['memberCountByRole'] == null
          ? null
          : MemberCountByRoleDto.fromJson(
              json['memberCountByRole'] as Map<String, dynamic>,
            ),
      role: json['role'] as String?,
      defaultEndPlace: json['defaultEndPlace'] == null
          ? null
          : PlaceDetailDto.fromJson(
              json['defaultEndPlace'] as Map<String, dynamic>,
            ),
      enableRoutePlanner: json['enableRoutePlanner'] as bool?,
      geometry: json['geometry'] == null
          ? null
          : TeamDetailDtoGeometry.fromJson(
              json['geometry'] as Map<String, dynamic>,
            ),
      visibilityEditable: json['visibilityEditable'] as bool?,
      logoUrl: json['logoUrl'] as String?,
      pages: (json['pages'] as List<dynamic>?)
          ?.map((e) => TeamPageSummaryDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      publicContentAllowed: json['publicContentAllowed'] as bool?,
      excerpt: json['excerpt'] as String?,
      memberLimit: (json['memberLimit'] as num?)?.toInt(),
      plannerQuota: json['plannerQuota'] == null
          ? null
          : PlannerQuotaDto.fromJson(
              json['plannerQuota'] as Map<String, dynamic>,
            ),
      defaultStartPlace: json['defaultStartPlace'] == null
          ? null
          : PlaceDetailDto.fromJson(
              json['defaultStartPlace'] as Map<String, dynamic>,
            ),
      addMemberAllowed: json['addMemberAllowed'] as bool?,
    );

Map<String, dynamic> _$TeamDetailDtoToJson(
  _TeamDetailDto instance,
) => <String, dynamic>{
  'defaultContentVisibility': instance.defaultContentVisibility,
  'name': instance.name,
  'slug': instance.slug,
  'about': instance.about.toJson(),
  'enableMemberDirectory': instance.enableMemberDirectory,
  'visibility': instance.visibility,
  'enableTrips': instance.enableTrips,
  'enableAds': instance.enableAds,
  'enablePosts': instance.enablePosts,
  'enableRides': instance.enableRides,
  'enableRoutes': instance.enableRoutes,
  'id': instance.id,
  'enableGroupCapacity': instance.enableGroupCapacity,
  'enableGroupLeader': instance.enableGroupLeader,
  'postsAsTeamByDefault': instance.postsAsTeamByDefault,
  'joinable': instance.joinable,
  'recentPostCount': instance.recentPostCount,
  'memberCount': instance.memberCount,
  'upcomingRideCount': instance.upcomingRideCount,
  'routeCount': instance.routeCount,
  'upcomingTripCount': instance.upcomingTripCount,
  'timezone': instance.timezone,
  'allowedContentVisibilities': instance.allowedContentVisibilities.toJson(),
  'tier': instance.tier,
  'createdAt': instance.createdAt,
  'permissions': instance.permissions.toJson(),
  'memberCountByRole': instance.memberCountByRole?.toJson(),
  'role': instance.role,
  'defaultEndPlace': instance.defaultEndPlace?.toJson(),
  'enableRoutePlanner': instance.enableRoutePlanner,
  'geometry': instance.geometry?.toJson(),
  'visibilityEditable': instance.visibilityEditable,
  'logoUrl': instance.logoUrl,
  'pages': instance.pages?.map((e) => e.toJson()).toList(),
  'publicContentAllowed': instance.publicContentAllowed,
  'excerpt': instance.excerpt,
  'memberLimit': instance.memberLimit,
  'plannerQuota': instance.plannerQuota?.toJson(),
  'defaultStartPlace': instance.defaultStartPlace?.toJson(),
  'addMemberAllowed': instance.addMemberAllowed,
};

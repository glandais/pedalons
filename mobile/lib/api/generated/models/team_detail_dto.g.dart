// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_detail_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamDetailDto _$TeamDetailDtoFromJson(Map<String, dynamic> json) =>
    _TeamDetailDto(
      addMemberAllowed: json['addMemberAllowed'] as bool,
      name: json['name'] as String,
      slug: json['slug'] as String,
      about: MediaDto.fromJson(json['about'] as Map<String, dynamic>),
      tier: json['tier'] as String,
      publicContentAllowed: json['publicContentAllowed'] as bool,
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
      visibilityEditable: json['visibilityEditable'] as bool,
      joinable: json['joinable'] as bool,
      recentPostCount: (json['recentPostCount'] as num).toInt(),
      enableRoutePlanner: json['enableRoutePlanner'] as bool,
      memberCount: (json['memberCount'] as num).toInt(),
      upcomingRideCount: (json['upcomingRideCount'] as num).toInt(),
      routeCount: (json['routeCount'] as num).toInt(),
      upcomingTripCount: (json['upcomingTripCount'] as num).toInt(),
      allowedContentVisibilities: ContentVisibilitiesDto.fromJson(
        json['allowedContentVisibilities'] as Map<String, dynamic>,
      ),
      timezone: json['timezone'] as String,
      createdAt: json['createdAt'] as String,
      defaultContentVisibility: json['defaultContentVisibility'] as String,
      geometry: json['geometry'] == null
          ? null
          : TeamDetailDtoGeometry.fromJson(
              json['geometry'] as Map<String, dynamic>,
            ),
      memberCountByRole: json['memberCountByRole'] == null
          ? null
          : MemberCountByRoleDto.fromJson(
              json['memberCountByRole'] as Map<String, dynamic>,
            ),
      defaultEndPlace: json['defaultEndPlace'] == null
          ? null
          : PlaceDetailDto.fromJson(
              json['defaultEndPlace'] as Map<String, dynamic>,
            ),
      pages: (json['pages'] as List<dynamic>?)
          ?.map((e) => TeamPageSummaryDto.fromJson(e as Map<String, dynamic>))
          .toList(),
      logoUrl: json['logoUrl'] as String?,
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
      role: json['role'] as String?,
    );

Map<String, dynamic> _$TeamDetailDtoToJson(
  _TeamDetailDto instance,
) => <String, dynamic>{
  'addMemberAllowed': instance.addMemberAllowed,
  'name': instance.name,
  'slug': instance.slug,
  'about': instance.about.toJson(),
  'tier': instance.tier,
  'publicContentAllowed': instance.publicContentAllowed,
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
  'visibilityEditable': instance.visibilityEditable,
  'joinable': instance.joinable,
  'recentPostCount': instance.recentPostCount,
  'enableRoutePlanner': instance.enableRoutePlanner,
  'memberCount': instance.memberCount,
  'upcomingRideCount': instance.upcomingRideCount,
  'routeCount': instance.routeCount,
  'upcomingTripCount': instance.upcomingTripCount,
  'allowedContentVisibilities': instance.allowedContentVisibilities.toJson(),
  'timezone': instance.timezone,
  'createdAt': instance.createdAt,
  'defaultContentVisibility': instance.defaultContentVisibility,
  'geometry': instance.geometry?.toJson(),
  'memberCountByRole': instance.memberCountByRole?.toJson(),
  'defaultEndPlace': instance.defaultEndPlace?.toJson(),
  'pages': instance.pages?.map((e) => e.toJson()).toList(),
  'logoUrl': instance.logoUrl,
  'excerpt': instance.excerpt,
  'memberLimit': instance.memberLimit,
  'plannerQuota': instance.plannerQuota?.toJson(),
  'defaultStartPlace': instance.defaultStartPlace?.toJson(),
  'role': instance.role,
};

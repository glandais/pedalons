// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'team_detail_dto.dart';

// **************************************************************************
// JsonSerializableGenerator
// **************************************************************************

_TeamDetailDto _$TeamDetailDtoFromJson(Map<String, dynamic> json) =>
    _TeamDetailDto(
      enableRoutePlanner: json['enableRoutePlanner'] as bool,
      name: json['name'] as String,
      slug: json['slug'] as String,
      about: MediaDto.fromJson(json['about'] as Map<String, dynamic>),
      enableRoutes: json['enableRoutes'] as bool,
      visibility: json['visibility'] as String,
      enableTrips: json['enableTrips'] as bool,
      enableAds: json['enableAds'] as bool,
      enablePosts: json['enablePosts'] as bool,
      enableRides: json['enableRides'] as bool,
      id: json['id'] as String,
      enableMemberDirectory: json['enableMemberDirectory'] as bool,
      postsAsTeamByDefault: json['postsAsTeamByDefault'] as bool,
      visibilityEditable: json['visibilityEditable'] as bool,
      joinable: json['joinable'] as bool,
      addMemberAllowed: json['addMemberAllowed'] as bool,
      defaultContentVisibility: json['defaultContentVisibility'] as String,
      memberCount: (json['memberCount'] as num).toInt(),
      upcomingRideCount: (json['upcomingRideCount'] as num).toInt(),
      routeCount: (json['routeCount'] as num).toInt(),
      upcomingTripCount: (json['upcomingTripCount'] as num).toInt(),
      recentPostCount: (json['recentPostCount'] as num).toInt(),
      createdAt: json['createdAt'] as String,
      publicContentAllowed: json['publicContentAllowed'] as bool,
      allowedContentVisibilities: ContentVisibilitiesDto.fromJson(
        json['allowedContentVisibilities'] as Map<String, dynamic>,
      ),
      timezone: json['timezone'] as String,
      tier: json['tier'] as String,
      geometry: json['geometry'] == null
          ? null
          : TeamDetailDtoGeometry.fromJson(
              json['geometry'] as Map<String, dynamic>,
            ),
      role: json['role'] as String?,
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
      pages: (json['pages'] as List<dynamic>?)
          ?.map((e) => TeamPageSummaryDto.fromJson(e as Map<String, dynamic>))
          .toList(),
    );

Map<String, dynamic> _$TeamDetailDtoToJson(
  _TeamDetailDto instance,
) => <String, dynamic>{
  'enableRoutePlanner': instance.enableRoutePlanner,
  'name': instance.name,
  'slug': instance.slug,
  'about': instance.about.toJson(),
  'enableRoutes': instance.enableRoutes,
  'visibility': instance.visibility,
  'enableTrips': instance.enableTrips,
  'enableAds': instance.enableAds,
  'enablePosts': instance.enablePosts,
  'enableRides': instance.enableRides,
  'id': instance.id,
  'enableMemberDirectory': instance.enableMemberDirectory,
  'postsAsTeamByDefault': instance.postsAsTeamByDefault,
  'visibilityEditable': instance.visibilityEditable,
  'joinable': instance.joinable,
  'addMemberAllowed': instance.addMemberAllowed,
  'defaultContentVisibility': instance.defaultContentVisibility,
  'memberCount': instance.memberCount,
  'upcomingRideCount': instance.upcomingRideCount,
  'routeCount': instance.routeCount,
  'upcomingTripCount': instance.upcomingTripCount,
  'recentPostCount': instance.recentPostCount,
  'createdAt': instance.createdAt,
  'publicContentAllowed': instance.publicContentAllowed,
  'allowedContentVisibilities': instance.allowedContentVisibilities.toJson(),
  'timezone': instance.timezone,
  'tier': instance.tier,
  'geometry': instance.geometry?.toJson(),
  'role': instance.role,
  'defaultEndPlace': instance.defaultEndPlace?.toJson(),
  'memberCountByRole': instance.memberCountByRole?.toJson(),
  'logoUrl': instance.logoUrl,
  'excerpt': instance.excerpt,
  'memberLimit': instance.memberLimit,
  'plannerQuota': instance.plannerQuota?.toJson(),
  'defaultStartPlace': instance.defaultStartPlace?.toJson(),
  'pages': instance.pages?.map((e) => e.toJson()).toList(),
};

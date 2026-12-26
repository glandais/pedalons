// GENERATED CODE - DO NOT MODIFY BY HAND
// coverage:ignore-file
// ignore_for_file: type=lint, type=warning, deprecated_member_use, deprecated_member_use_from_same_package
// ignore_for_file: unused_element, deprecated_member_use, deprecated_member_use_from_same_package, use_function_type_syntax_for_parameters, unnecessary_const, avoid_init_to_null, invalid_override_different_default_values_named, prefer_expression_function_bodies, annotate_overrides, invalid_annotation_target, unnecessary_question_mark

part of 'team_detail_dto.dart';

// **************************************************************************
// FreezedGenerator
// **************************************************************************

// GENERATED CODE - DO NOT MODIFY BY HAND
// dart format off
T _$identity<T>(T value) => value;

/// @nodoc
mixin _$TeamDetailDto {

/// Whether ride groups carry a maximum size. Clients hide the size field when false; the ride DTOs then carry null maxParticipants and false full. Only the team's administrators change it (PUT /teams/{slug}).
 bool get enableGroupCapacity;/// Team name
 String get name;/// Team URL slug
 String get slug;/// About page content
 MediaDto get about;/// The team's plan, set by a platform admin only. FREE caps the members and the route planner saves, UNLOCKED lifts both caps.
 String get tier;/// The visibility a creation form starts from: the team's own, so TEAM for a private team. Not for ads, which are always TEAM.
 String get defaultContentVisibility;/// The visibilities the team accepts for each type of content: what a creation form offers. The same for every caller who may read the team — the server still decides who may write. Every team, private included, may publish as TEAM, PUBLIC_UNLISTED or PUBLIC (in a private team the last two mean readable by link only); ads stay TEAM.
 ContentVisibilitiesDto get allowedContentVisibilities;/// Whether the team is public
 String get visibility;/// Trips enabled
 bool get enableTrips;/// Ads enabled
 bool get enableAds;/// Posts enabled
 bool get enablePosts;/// Rides enabled
 bool get enableRides;/// Routes enabled
 bool get enableRoutes;/// Whether the member directory is readable by every member and not just by administrators. Clients use it to decide whether to offer the directory at all: an entry that always leads to a 403 is worse than no entry. Organisers see the directory whatever its value, but only get each member's role and join date when it is true.
 bool get enableMemberDirectory;/// Team ID (TSID)
 String get id;/// Whether a ride group may have a capitaine. Clients hide the capitaine picker when false; RideGroupDto.leader is then null. Only the team's administrators change it (PUT /teams/{slug}).
 bool get enableGroupLeader;/// Whether captains and organizers may tell, after a ride, who came and how it went. Clients hide the after-ride section when false. Since 23.5.0
 bool get enableRideStories;/// Whether the team's rides have discussions, and their groups channels, instead of comments. Set by the platform's administrators. Since 23.8.0
 bool get messagingEnabled;/// Whether captains and organizers may tick, at the start of a ride, who is there. Since 23.6.0
 bool get enableRollCall;/// Whether a new post starts signed by the team rather than by its author — the initial value of the editor's « on behalf of the team » box.
 bool get postsAsTeamByDefault;/// The team's IANA zone: the one its rides, trips and posts fall back on when no place locates them. Administrators change it through TeamRequest.timezone.
 String get timezone;/// Whether any domain user can join this team freely. Only meaningful for a public or unlisted team; set by the team's admins through TeamRequest.joinable.
 bool get joinable;/// Team creation timestamp
 String get createdAt;/// What the caller may create in the team, or change of it: role and scopes of the token crossed by the server. An application reads this, not role, to know which of its calls would be accepted.
 TeamPermissionsDto get permissions;/// Number of team members
 int get memberCount;/// Rides of this team dated in the future that the caller may open. Follows the same visibility rules as the ride listing, so it never announces more than the caller can actually see.
 int get upcomingRideCount;/// Routes of this team the caller may open, under the same visibility rules as the route listing.
 int get routeCount;/// Published posts of this team dated within the last 7 days (and not in the future) that the caller may open, under the same visibility rules as the post listing. Feeds the activity line of a member's team card. 0 when posts are disabled.
 int get recentPostCount;/// Trips of this team starting in the future that the caller may open, under the same visibility rules as the trip listing. 0 when trips are disabled.
 int get upcomingTripCount;/// Members per role. Only for the team's administrators (platform admins included): null for everyone else, and in the team listings.
 MemberCountByRoleDto? get memberCountByRole;/// Current user's role (null if not a member). The real membership, platform admins included: their extra rights come from the platform role of /api/me, not from this field.
 String? get role;/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@Deprecated('This is marked as deprecated') bool? get enableRoutePlanner;/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@Deprecated('This is marked as deprecated') bool? get addMemberAllowed;/// Team location coordinates [longitude, latitude]
 TeamDetailDtoGeometry? get geometry;/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@Deprecated('This is marked as deprecated') bool? get visibilityEditable;/// Additional team pages
 List<TeamPageSummaryDto>? get pages;/// URL template of the team's logo, when it has one. Same picture as about.assets.logo, hoisted so a card does not have to walk the asset inventory to find it. Opaque URL: may carry a query string; substitute {size} only.
 String? get logoUrl;/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@Deprecated('This is marked as deprecated') bool? get publicContentAllowed;/// Plain-text opening of the about page, flattened and cut on a word boundary at about 200 characters. Null when the about page holds no text. Lets a team card render its two lines without parsing the markdown client-side.
 String? get excerpt;/// The most members the team may hold, pending invitations included; null when unlimited. Compare with memberCount.
 int? get memberLimit;/// Where the team's route planner quota stands this month: the saves of a track drawn on the map, against the plan's limit (null when unlimited). Only for a caller who may create routes in the team, and only when one team is read: null for everyone else and in the team listings. Clients show no counter; they close « draw on the map » when used >= limit already.
 PlannerQuotaDto? get plannerQuota;/// Default start place of a new ride. Places are organizer-only data: filled only when one team is read by someone who may list its places, null for everyone else and in the team listings.
 PlaceDetailDto? get defaultStartPlace;/// Default end place of a new ride. Same visibility rule as defaultStartPlace.
 PlaceDetailDto? get defaultEndPlace;/// Where the caller's own request to join stands, for a signed-in non-member: PENDING, or DECLINED with the date from which they may ask again. Null otherwise. Read on a single team only. Since 23.4.0
 JoinRequestDto? get joinRequest;
/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
$TeamDetailDtoCopyWith<TeamDetailDto> get copyWith => _$TeamDetailDtoCopyWithImpl<TeamDetailDto>(this as TeamDetailDto, _$identity);

  /// Serializes this TeamDetailDto to a JSON map.
  Map<String, dynamic> toJson();


@override
bool operator ==(Object other) {
  final _this = this as TeamDetailDto;
  return identical(this, other) || (other.runtimeType == runtimeType&&other is TeamDetailDto&&(identical(other.enableGroupCapacity, _this.enableGroupCapacity) || other.enableGroupCapacity == _this.enableGroupCapacity)&&(identical(other.name, _this.name) || other.name == _this.name)&&(identical(other.slug, _this.slug) || other.slug == _this.slug)&&(identical(other.about, _this.about) || other.about == _this.about)&&(identical(other.tier, _this.tier) || other.tier == _this.tier)&&(identical(other.defaultContentVisibility, _this.defaultContentVisibility) || other.defaultContentVisibility == _this.defaultContentVisibility)&&(identical(other.allowedContentVisibilities, _this.allowedContentVisibilities) || other.allowedContentVisibilities == _this.allowedContentVisibilities)&&(identical(other.visibility, _this.visibility) || other.visibility == _this.visibility)&&(identical(other.enableTrips, _this.enableTrips) || other.enableTrips == _this.enableTrips)&&(identical(other.enableAds, _this.enableAds) || other.enableAds == _this.enableAds)&&(identical(other.enablePosts, _this.enablePosts) || other.enablePosts == _this.enablePosts)&&(identical(other.enableRides, _this.enableRides) || other.enableRides == _this.enableRides)&&(identical(other.enableRoutes, _this.enableRoutes) || other.enableRoutes == _this.enableRoutes)&&(identical(other.enableMemberDirectory, _this.enableMemberDirectory) || other.enableMemberDirectory == _this.enableMemberDirectory)&&(identical(other.id, _this.id) || other.id == _this.id)&&(identical(other.enableGroupLeader, _this.enableGroupLeader) || other.enableGroupLeader == _this.enableGroupLeader)&&(identical(other.enableRideStories, _this.enableRideStories) || other.enableRideStories == _this.enableRideStories)&&(identical(other.messagingEnabled, _this.messagingEnabled) || other.messagingEnabled == _this.messagingEnabled)&&(identical(other.enableRollCall, _this.enableRollCall) || other.enableRollCall == _this.enableRollCall)&&(identical(other.postsAsTeamByDefault, _this.postsAsTeamByDefault) || other.postsAsTeamByDefault == _this.postsAsTeamByDefault)&&(identical(other.timezone, _this.timezone) || other.timezone == _this.timezone)&&(identical(other.joinable, _this.joinable) || other.joinable == _this.joinable)&&(identical(other.createdAt, _this.createdAt) || other.createdAt == _this.createdAt)&&(identical(other.permissions, _this.permissions) || other.permissions == _this.permissions)&&(identical(other.memberCount, _this.memberCount) || other.memberCount == _this.memberCount)&&(identical(other.upcomingRideCount, _this.upcomingRideCount) || other.upcomingRideCount == _this.upcomingRideCount)&&(identical(other.routeCount, _this.routeCount) || other.routeCount == _this.routeCount)&&(identical(other.recentPostCount, _this.recentPostCount) || other.recentPostCount == _this.recentPostCount)&&(identical(other.upcomingTripCount, _this.upcomingTripCount) || other.upcomingTripCount == _this.upcomingTripCount)&&(identical(other.memberCountByRole, _this.memberCountByRole) || other.memberCountByRole == _this.memberCountByRole)&&(identical(other.role, _this.role) || other.role == _this.role)&&(identical(other.enableRoutePlanner, _this.enableRoutePlanner) || other.enableRoutePlanner == _this.enableRoutePlanner)&&(identical(other.addMemberAllowed, _this.addMemberAllowed) || other.addMemberAllowed == _this.addMemberAllowed)&&(identical(other.geometry, _this.geometry) || other.geometry == _this.geometry)&&(identical(other.visibilityEditable, _this.visibilityEditable) || other.visibilityEditable == _this.visibilityEditable)&&const DeepCollectionEquality().equals(other.pages, _this.pages)&&(identical(other.logoUrl, _this.logoUrl) || other.logoUrl == _this.logoUrl)&&(identical(other.publicContentAllowed, _this.publicContentAllowed) || other.publicContentAllowed == _this.publicContentAllowed)&&(identical(other.excerpt, _this.excerpt) || other.excerpt == _this.excerpt)&&(identical(other.memberLimit, _this.memberLimit) || other.memberLimit == _this.memberLimit)&&(identical(other.plannerQuota, _this.plannerQuota) || other.plannerQuota == _this.plannerQuota)&&(identical(other.defaultStartPlace, _this.defaultStartPlace) || other.defaultStartPlace == _this.defaultStartPlace)&&(identical(other.defaultEndPlace, _this.defaultEndPlace) || other.defaultEndPlace == _this.defaultEndPlace)&&(identical(other.joinRequest, _this.joinRequest) || other.joinRequest == _this.joinRequest));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
  final _this = this as TeamDetailDto;
  return Object.hashAll([runtimeType,_this.enableGroupCapacity,_this.name,_this.slug,_this.about,_this.tier,_this.defaultContentVisibility,_this.allowedContentVisibilities,_this.visibility,_this.enableTrips,_this.enableAds,_this.enablePosts,_this.enableRides,_this.enableRoutes,_this.enableMemberDirectory,_this.id,_this.enableGroupLeader,_this.enableRideStories,_this.messagingEnabled,_this.enableRollCall,_this.postsAsTeamByDefault,_this.timezone,_this.joinable,_this.createdAt,_this.permissions,_this.memberCount,_this.upcomingRideCount,_this.routeCount,_this.recentPostCount,_this.upcomingTripCount,_this.memberCountByRole,_this.role,_this.enableRoutePlanner,_this.addMemberAllowed,_this.geometry,_this.visibilityEditable,const DeepCollectionEquality().hash(_this.pages),_this.logoUrl,_this.publicContentAllowed,_this.excerpt,_this.memberLimit,_this.plannerQuota,_this.defaultStartPlace,_this.defaultEndPlace,_this.joinRequest]);
}

@override
String toString() {
  final _this = this as TeamDetailDto;
  return 'TeamDetailDto(enableGroupCapacity: ${_this.enableGroupCapacity}, name: ${_this.name}, slug: ${_this.slug}, about: ${_this.about}, tier: ${_this.tier}, defaultContentVisibility: ${_this.defaultContentVisibility}, allowedContentVisibilities: ${_this.allowedContentVisibilities}, visibility: ${_this.visibility}, enableTrips: ${_this.enableTrips}, enableAds: ${_this.enableAds}, enablePosts: ${_this.enablePosts}, enableRides: ${_this.enableRides}, enableRoutes: ${_this.enableRoutes}, enableMemberDirectory: ${_this.enableMemberDirectory}, id: ${_this.id}, enableGroupLeader: ${_this.enableGroupLeader}, enableRideStories: ${_this.enableRideStories}, messagingEnabled: ${_this.messagingEnabled}, enableRollCall: ${_this.enableRollCall}, postsAsTeamByDefault: ${_this.postsAsTeamByDefault}, timezone: ${_this.timezone}, joinable: ${_this.joinable}, createdAt: ${_this.createdAt}, permissions: ${_this.permissions}, memberCount: ${_this.memberCount}, upcomingRideCount: ${_this.upcomingRideCount}, routeCount: ${_this.routeCount}, recentPostCount: ${_this.recentPostCount}, upcomingTripCount: ${_this.upcomingTripCount}, memberCountByRole: ${_this.memberCountByRole}, role: ${_this.role}, enableRoutePlanner: ${_this.enableRoutePlanner}, addMemberAllowed: ${_this.addMemberAllowed}, geometry: ${_this.geometry}, visibilityEditable: ${_this.visibilityEditable}, pages: ${_this.pages}, logoUrl: ${_this.logoUrl}, publicContentAllowed: ${_this.publicContentAllowed}, excerpt: ${_this.excerpt}, memberLimit: ${_this.memberLimit}, plannerQuota: ${_this.plannerQuota}, defaultStartPlace: ${_this.defaultStartPlace}, defaultEndPlace: ${_this.defaultEndPlace}, joinRequest: ${_this.joinRequest})';
}


}

/// @nodoc
abstract mixin class $TeamDetailDtoCopyWith<$Res>  {
  factory $TeamDetailDtoCopyWith(TeamDetailDto value, $Res Function(TeamDetailDto) _then) = _$TeamDetailDtoCopyWithImpl;
@useResult
$Res call({
 bool enableGroupCapacity, String name, String slug, MediaDto about, String tier, String defaultContentVisibility, ContentVisibilitiesDto allowedContentVisibilities, String visibility, bool enableTrips, bool enableAds, bool enablePosts, bool enableRides, bool enableRoutes, bool enableMemberDirectory, String id, bool enableGroupLeader, bool enableRideStories, bool messagingEnabled, bool enableRollCall, bool postsAsTeamByDefault, String timezone, bool joinable, String createdAt, TeamPermissionsDto permissions, int memberCount, int upcomingRideCount, int routeCount, int recentPostCount, int upcomingTripCount, MemberCountByRoleDto? memberCountByRole, String? role,@Deprecated('This is marked as deprecated') bool? enableRoutePlanner,@Deprecated('This is marked as deprecated') bool? addMemberAllowed, TeamDetailDtoGeometry? geometry,@Deprecated('This is marked as deprecated') bool? visibilityEditable, List<TeamPageSummaryDto>? pages, String? logoUrl,@Deprecated('This is marked as deprecated') bool? publicContentAllowed, String? excerpt, int? memberLimit, PlannerQuotaDto? plannerQuota, PlaceDetailDto? defaultStartPlace, PlaceDetailDto? defaultEndPlace, JoinRequestDto? joinRequest
});


$MediaDtoCopyWith<$Res> get about;$ContentVisibilitiesDtoCopyWith<$Res> get allowedContentVisibilities;$TeamPermissionsDtoCopyWith<$Res> get permissions;$MemberCountByRoleDtoCopyWith<$Res>? get memberCountByRole;$TeamDetailDtoGeometryCopyWith<$Res>? get geometry;$PlannerQuotaDtoCopyWith<$Res>? get plannerQuota;$PlaceDetailDtoCopyWith<$Res>? get defaultStartPlace;$PlaceDetailDtoCopyWith<$Res>? get defaultEndPlace;$JoinRequestDtoCopyWith<$Res>? get joinRequest;

}
/// @nodoc
class _$TeamDetailDtoCopyWithImpl<$Res>
    implements $TeamDetailDtoCopyWith<$Res> {
  _$TeamDetailDtoCopyWithImpl(this._self, this._then);

  final TeamDetailDto _self;
  final $Res Function(TeamDetailDto) _then;

/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@pragma('vm:prefer-inline') @override $Res call({Object? enableGroupCapacity = null,Object? name = null,Object? slug = null,Object? about = null,Object? tier = null,Object? defaultContentVisibility = null,Object? allowedContentVisibilities = null,Object? visibility = null,Object? enableTrips = null,Object? enableAds = null,Object? enablePosts = null,Object? enableRides = null,Object? enableRoutes = null,Object? enableMemberDirectory = null,Object? id = null,Object? enableGroupLeader = null,Object? enableRideStories = null,Object? messagingEnabled = null,Object? enableRollCall = null,Object? postsAsTeamByDefault = null,Object? timezone = null,Object? joinable = null,Object? createdAt = null,Object? permissions = null,Object? memberCount = null,Object? upcomingRideCount = null,Object? routeCount = null,Object? recentPostCount = null,Object? upcomingTripCount = null,Object? memberCountByRole = freezed,Object? role = freezed,Object? enableRoutePlanner = freezed,Object? addMemberAllowed = freezed,Object? geometry = freezed,Object? visibilityEditable = freezed,Object? pages = freezed,Object? logoUrl = freezed,Object? publicContentAllowed = freezed,Object? excerpt = freezed,Object? memberLimit = freezed,Object? plannerQuota = freezed,Object? defaultStartPlace = freezed,Object? defaultEndPlace = freezed,Object? joinRequest = freezed,}) {
  return _then(TeamDetailDto(
enableGroupCapacity: null == enableGroupCapacity ? _self.enableGroupCapacity : enableGroupCapacity // ignore: cast_nullable_to_non_nullable
as bool,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,about: null == about ? _self.about : about // ignore: cast_nullable_to_non_nullable
as MediaDto,tier: null == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String,defaultContentVisibility: null == defaultContentVisibility ? _self.defaultContentVisibility : defaultContentVisibility // ignore: cast_nullable_to_non_nullable
as String,allowedContentVisibilities: null == allowedContentVisibilities ? _self.allowedContentVisibilities : allowedContentVisibilities // ignore: cast_nullable_to_non_nullable
as ContentVisibilitiesDto,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,enableTrips: null == enableTrips ? _self.enableTrips : enableTrips // ignore: cast_nullable_to_non_nullable
as bool,enableAds: null == enableAds ? _self.enableAds : enableAds // ignore: cast_nullable_to_non_nullable
as bool,enablePosts: null == enablePosts ? _self.enablePosts : enablePosts // ignore: cast_nullable_to_non_nullable
as bool,enableRides: null == enableRides ? _self.enableRides : enableRides // ignore: cast_nullable_to_non_nullable
as bool,enableRoutes: null == enableRoutes ? _self.enableRoutes : enableRoutes // ignore: cast_nullable_to_non_nullable
as bool,enableMemberDirectory: null == enableMemberDirectory ? _self.enableMemberDirectory : enableMemberDirectory // ignore: cast_nullable_to_non_nullable
as bool,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,enableGroupLeader: null == enableGroupLeader ? _self.enableGroupLeader : enableGroupLeader // ignore: cast_nullable_to_non_nullable
as bool,enableRideStories: null == enableRideStories ? _self.enableRideStories : enableRideStories // ignore: cast_nullable_to_non_nullable
as bool,messagingEnabled: null == messagingEnabled ? _self.messagingEnabled : messagingEnabled // ignore: cast_nullable_to_non_nullable
as bool,enableRollCall: null == enableRollCall ? _self.enableRollCall : enableRollCall // ignore: cast_nullable_to_non_nullable
as bool,postsAsTeamByDefault: null == postsAsTeamByDefault ? _self.postsAsTeamByDefault : postsAsTeamByDefault // ignore: cast_nullable_to_non_nullable
as bool,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,joinable: null == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as TeamPermissionsDto,memberCount: null == memberCount ? _self.memberCount : memberCount // ignore: cast_nullable_to_non_nullable
as int,upcomingRideCount: null == upcomingRideCount ? _self.upcomingRideCount : upcomingRideCount // ignore: cast_nullable_to_non_nullable
as int,routeCount: null == routeCount ? _self.routeCount : routeCount // ignore: cast_nullable_to_non_nullable
as int,recentPostCount: null == recentPostCount ? _self.recentPostCount : recentPostCount // ignore: cast_nullable_to_non_nullable
as int,upcomingTripCount: null == upcomingTripCount ? _self.upcomingTripCount : upcomingTripCount // ignore: cast_nullable_to_non_nullable
as int,memberCountByRole: freezed == memberCountByRole ? _self.memberCountByRole : memberCountByRole // ignore: cast_nullable_to_non_nullable
as MemberCountByRoleDto?,role: freezed == role ? _self.role : role // ignore: cast_nullable_to_non_nullable
as String?,enableRoutePlanner: freezed == enableRoutePlanner ? _self.enableRoutePlanner : enableRoutePlanner // ignore: cast_nullable_to_non_nullable
as bool?,addMemberAllowed: freezed == addMemberAllowed ? _self.addMemberAllowed : addMemberAllowed // ignore: cast_nullable_to_non_nullable
as bool?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as TeamDetailDtoGeometry?,visibilityEditable: freezed == visibilityEditable ? _self.visibilityEditable : visibilityEditable // ignore: cast_nullable_to_non_nullable
as bool?,pages: freezed == pages ? _self.pages : pages // ignore: cast_nullable_to_non_nullable
as List<TeamPageSummaryDto>?,logoUrl: freezed == logoUrl ? _self.logoUrl : logoUrl // ignore: cast_nullable_to_non_nullable
as String?,publicContentAllowed: freezed == publicContentAllowed ? _self.publicContentAllowed : publicContentAllowed // ignore: cast_nullable_to_non_nullable
as bool?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,memberLimit: freezed == memberLimit ? _self.memberLimit : memberLimit // ignore: cast_nullable_to_non_nullable
as int?,plannerQuota: freezed == plannerQuota ? _self.plannerQuota : plannerQuota // ignore: cast_nullable_to_non_nullable
as PlannerQuotaDto?,defaultStartPlace: freezed == defaultStartPlace ? _self.defaultStartPlace : defaultStartPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,defaultEndPlace: freezed == defaultEndPlace ? _self.defaultEndPlace : defaultEndPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,joinRequest: freezed == joinRequest ? _self.joinRequest : joinRequest // ignore: cast_nullable_to_non_nullable
as JoinRequestDto?,
  ));
}
/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get about {
  
  return $MediaDtoCopyWith<$Res>(_self.about, (value) {
    return _then(_self.copyWith(about: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentVisibilitiesDtoCopyWith<$Res> get allowedContentVisibilities {
  
  return $ContentVisibilitiesDtoCopyWith<$Res>(_self.allowedContentVisibilities, (value) {
    return _then(_self.copyWith(allowedContentVisibilities: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPermissionsDtoCopyWith<$Res> get permissions {
  
  return $TeamPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MemberCountByRoleDtoCopyWith<$Res>? get memberCountByRole {
    if (_self.memberCountByRole == null) {
    return null;
  }

  return $MemberCountByRoleDtoCopyWith<$Res>(_self.memberCountByRole!, (value) {
    return _then(_self.copyWith(memberCountByRole: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamDetailDtoGeometryCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $TeamDetailDtoGeometryCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlannerQuotaDtoCopyWith<$Res>? get plannerQuota {
    if (_self.plannerQuota == null) {
    return null;
  }

  return $PlannerQuotaDtoCopyWith<$Res>(_self.plannerQuota!, (value) {
    return _then(_self.copyWith(plannerQuota: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get defaultStartPlace {
    if (_self.defaultStartPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.defaultStartPlace!, (value) {
    return _then(_self.copyWith(defaultStartPlace: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get defaultEndPlace {
    if (_self.defaultEndPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.defaultEndPlace!, (value) {
    return _then(_self.copyWith(defaultEndPlace: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$JoinRequestDtoCopyWith<$Res>? get joinRequest {
    if (_self.joinRequest == null) {
    return null;
  }

  return $JoinRequestDtoCopyWith<$Res>(_self.joinRequest!, (value) {
    return _then(_self.copyWith(joinRequest: value));
  });
}
}


/// Adds pattern-matching-related methods to [TeamDetailDto].
extension TeamDetailDtoPatterns on TeamDetailDto {
/// A variant of `map` that fallback to returning `orElse`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeMap<TResult extends Object?>(TResult Function( _TeamDetailDto value)?  $default,{required TResult orElse(),}){
final _that = this;
switch (_that) {
case _TeamDetailDto() when $default != null:
return $default(_that);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// Callbacks receives the raw object, upcasted.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case final Subclass2 value:
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult map<TResult extends Object?>(TResult Function( _TeamDetailDto value)  $default,){
final _that = this;
switch (_that) {
case _TeamDetailDto():
return $default(_that);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `map` that fallback to returning `null`.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case final Subclass value:
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? mapOrNull<TResult extends Object?>(TResult? Function( _TeamDetailDto value)?  $default,){
final _that = this;
switch (_that) {
case _TeamDetailDto() when $default != null:
return $default(_that);case _:
  return null;

}
}
/// A variant of `when` that fallback to an `orElse` callback.
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return orElse();
/// }
/// ```

@optionalTypeArgs TResult maybeWhen<TResult extends Object?>(TResult Function( bool enableGroupCapacity,  String name,  String slug,  MediaDto about,  String tier,  String defaultContentVisibility,  ContentVisibilitiesDto allowedContentVisibilities,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  String id,  bool enableGroupLeader,  bool enableRideStories,  bool messagingEnabled,  bool enableRollCall,  bool postsAsTeamByDefault,  String timezone,  bool joinable,  String createdAt,  TeamPermissionsDto permissions,  int memberCount,  int upcomingRideCount,  int routeCount,  int recentPostCount,  int upcomingTripCount,  MemberCountByRoleDto? memberCountByRole,  String? role, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed,  TeamDetailDtoGeometry? geometry, @Deprecated('This is marked as deprecated')  bool? visibilityEditable,  List<TeamPageSummaryDto>? pages,  String? logoUrl, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? excerpt,  int? memberLimit,  PlannerQuotaDto? plannerQuota,  PlaceDetailDto? defaultStartPlace,  PlaceDetailDto? defaultEndPlace,  JoinRequestDto? joinRequest)?  $default,{required TResult orElse(),}) {final _that = this;
switch (_that) {
case _TeamDetailDto() when $default != null:
return $default(_that.enableGroupCapacity,_that.name,_that.slug,_that.about,_that.tier,_that.defaultContentVisibility,_that.allowedContentVisibilities,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.id,_that.enableGroupLeader,_that.enableRideStories,_that.messagingEnabled,_that.enableRollCall,_that.postsAsTeamByDefault,_that.timezone,_that.joinable,_that.createdAt,_that.permissions,_that.memberCount,_that.upcomingRideCount,_that.routeCount,_that.recentPostCount,_that.upcomingTripCount,_that.memberCountByRole,_that.role,_that.enableRoutePlanner,_that.addMemberAllowed,_that.geometry,_that.visibilityEditable,_that.pages,_that.logoUrl,_that.publicContentAllowed,_that.excerpt,_that.memberLimit,_that.plannerQuota,_that.defaultStartPlace,_that.defaultEndPlace,_that.joinRequest);case _:
  return orElse();

}
}
/// A `switch`-like method, using callbacks.
///
/// As opposed to `map`, this offers destructuring.
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case Subclass2(:final field2):
///     return ...;
/// }
/// ```

@optionalTypeArgs TResult when<TResult extends Object?>(TResult Function( bool enableGroupCapacity,  String name,  String slug,  MediaDto about,  String tier,  String defaultContentVisibility,  ContentVisibilitiesDto allowedContentVisibilities,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  String id,  bool enableGroupLeader,  bool enableRideStories,  bool messagingEnabled,  bool enableRollCall,  bool postsAsTeamByDefault,  String timezone,  bool joinable,  String createdAt,  TeamPermissionsDto permissions,  int memberCount,  int upcomingRideCount,  int routeCount,  int recentPostCount,  int upcomingTripCount,  MemberCountByRoleDto? memberCountByRole,  String? role, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed,  TeamDetailDtoGeometry? geometry, @Deprecated('This is marked as deprecated')  bool? visibilityEditable,  List<TeamPageSummaryDto>? pages,  String? logoUrl, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? excerpt,  int? memberLimit,  PlannerQuotaDto? plannerQuota,  PlaceDetailDto? defaultStartPlace,  PlaceDetailDto? defaultEndPlace,  JoinRequestDto? joinRequest)  $default,) {final _that = this;
switch (_that) {
case _TeamDetailDto():
return $default(_that.enableGroupCapacity,_that.name,_that.slug,_that.about,_that.tier,_that.defaultContentVisibility,_that.allowedContentVisibilities,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.id,_that.enableGroupLeader,_that.enableRideStories,_that.messagingEnabled,_that.enableRollCall,_that.postsAsTeamByDefault,_that.timezone,_that.joinable,_that.createdAt,_that.permissions,_that.memberCount,_that.upcomingRideCount,_that.routeCount,_that.recentPostCount,_that.upcomingTripCount,_that.memberCountByRole,_that.role,_that.enableRoutePlanner,_that.addMemberAllowed,_that.geometry,_that.visibilityEditable,_that.pages,_that.logoUrl,_that.publicContentAllowed,_that.excerpt,_that.memberLimit,_that.plannerQuota,_that.defaultStartPlace,_that.defaultEndPlace,_that.joinRequest);case _:
  throw StateError('Unexpected subclass');

}
}
/// A variant of `when` that fallback to returning `null`
///
/// It is equivalent to doing:
/// ```dart
/// switch (sealedClass) {
///   case Subclass(:final field):
///     return ...;
///   case _:
///     return null;
/// }
/// ```

@optionalTypeArgs TResult? whenOrNull<TResult extends Object?>(TResult? Function( bool enableGroupCapacity,  String name,  String slug,  MediaDto about,  String tier,  String defaultContentVisibility,  ContentVisibilitiesDto allowedContentVisibilities,  String visibility,  bool enableTrips,  bool enableAds,  bool enablePosts,  bool enableRides,  bool enableRoutes,  bool enableMemberDirectory,  String id,  bool enableGroupLeader,  bool enableRideStories,  bool messagingEnabled,  bool enableRollCall,  bool postsAsTeamByDefault,  String timezone,  bool joinable,  String createdAt,  TeamPermissionsDto permissions,  int memberCount,  int upcomingRideCount,  int routeCount,  int recentPostCount,  int upcomingTripCount,  MemberCountByRoleDto? memberCountByRole,  String? role, @Deprecated('This is marked as deprecated')  bool? enableRoutePlanner, @Deprecated('This is marked as deprecated')  bool? addMemberAllowed,  TeamDetailDtoGeometry? geometry, @Deprecated('This is marked as deprecated')  bool? visibilityEditable,  List<TeamPageSummaryDto>? pages,  String? logoUrl, @Deprecated('This is marked as deprecated')  bool? publicContentAllowed,  String? excerpt,  int? memberLimit,  PlannerQuotaDto? plannerQuota,  PlaceDetailDto? defaultStartPlace,  PlaceDetailDto? defaultEndPlace,  JoinRequestDto? joinRequest)?  $default,) {final _that = this;
switch (_that) {
case _TeamDetailDto() when $default != null:
return $default(_that.enableGroupCapacity,_that.name,_that.slug,_that.about,_that.tier,_that.defaultContentVisibility,_that.allowedContentVisibilities,_that.visibility,_that.enableTrips,_that.enableAds,_that.enablePosts,_that.enableRides,_that.enableRoutes,_that.enableMemberDirectory,_that.id,_that.enableGroupLeader,_that.enableRideStories,_that.messagingEnabled,_that.enableRollCall,_that.postsAsTeamByDefault,_that.timezone,_that.joinable,_that.createdAt,_that.permissions,_that.memberCount,_that.upcomingRideCount,_that.routeCount,_that.recentPostCount,_that.upcomingTripCount,_that.memberCountByRole,_that.role,_that.enableRoutePlanner,_that.addMemberAllowed,_that.geometry,_that.visibilityEditable,_that.pages,_that.logoUrl,_that.publicContentAllowed,_that.excerpt,_that.memberLimit,_that.plannerQuota,_that.defaultStartPlace,_that.defaultEndPlace,_that.joinRequest);case _:
  return null;

}
}

}

/// @nodoc
@JsonSerializable()

class _TeamDetailDto implements TeamDetailDto {
  const _TeamDetailDto({required this.enableGroupCapacity, required this.name, required this.slug, required this.about, required this.tier, required this.defaultContentVisibility, required this.allowedContentVisibilities, required this.visibility, required this.enableTrips, required this.enableAds, required this.enablePosts, required this.enableRides, required this.enableRoutes, required this.enableMemberDirectory, required this.id, required this.enableGroupLeader, required this.enableRideStories, required this.messagingEnabled, required this.enableRollCall, required this.postsAsTeamByDefault, required this.timezone, required this.joinable, required this.createdAt, required this.permissions, required this.memberCount, required this.upcomingRideCount, required this.routeCount, required this.recentPostCount, required this.upcomingTripCount, this.memberCountByRole, this.role, @Deprecated('This is marked as deprecated') this.enableRoutePlanner, @Deprecated('This is marked as deprecated') this.addMemberAllowed, this.geometry, @Deprecated('This is marked as deprecated') this.visibilityEditable,  List<TeamPageSummaryDto>? pages, this.logoUrl, @Deprecated('This is marked as deprecated') this.publicContentAllowed, this.excerpt, this.memberLimit, this.plannerQuota, this.defaultStartPlace, this.defaultEndPlace, this.joinRequest}): _pages = pages;
  factory _TeamDetailDto.fromJson(Map<String, dynamic> json) => _$TeamDetailDtoFromJson(json);

/// Whether ride groups carry a maximum size. Clients hide the size field when false; the ride DTOs then carry null maxParticipants and false full. Only the team's administrators change it (PUT /teams/{slug}).
@override final  bool enableGroupCapacity;
/// Team name
@override final  String name;
/// Team URL slug
@override final  String slug;
/// About page content
@override final  MediaDto about;
/// The team's plan, set by a platform admin only. FREE caps the members and the route planner saves, UNLOCKED lifts both caps.
@override final  String tier;
/// The visibility a creation form starts from: the team's own, so TEAM for a private team. Not for ads, which are always TEAM.
@override final  String defaultContentVisibility;
/// The visibilities the team accepts for each type of content: what a creation form offers. The same for every caller who may read the team — the server still decides who may write. Every team, private included, may publish as TEAM, PUBLIC_UNLISTED or PUBLIC (in a private team the last two mean readable by link only); ads stay TEAM.
@override final  ContentVisibilitiesDto allowedContentVisibilities;
/// Whether the team is public
@override final  String visibility;
/// Trips enabled
@override final  bool enableTrips;
/// Ads enabled
@override final  bool enableAds;
/// Posts enabled
@override final  bool enablePosts;
/// Rides enabled
@override final  bool enableRides;
/// Routes enabled
@override final  bool enableRoutes;
/// Whether the member directory is readable by every member and not just by administrators. Clients use it to decide whether to offer the directory at all: an entry that always leads to a 403 is worse than no entry. Organisers see the directory whatever its value, but only get each member's role and join date when it is true.
@override final  bool enableMemberDirectory;
/// Team ID (TSID)
@override final  String id;
/// Whether a ride group may have a capitaine. Clients hide the capitaine picker when false; RideGroupDto.leader is then null. Only the team's administrators change it (PUT /teams/{slug}).
@override final  bool enableGroupLeader;
/// Whether captains and organizers may tell, after a ride, who came and how it went. Clients hide the after-ride section when false. Since 23.5.0
@override final  bool enableRideStories;
/// Whether the team's rides have discussions, and their groups channels, instead of comments. Set by the platform's administrators. Since 23.8.0
@override final  bool messagingEnabled;
/// Whether captains and organizers may tick, at the start of a ride, who is there. Since 23.6.0
@override final  bool enableRollCall;
/// Whether a new post starts signed by the team rather than by its author — the initial value of the editor's « on behalf of the team » box.
@override final  bool postsAsTeamByDefault;
/// The team's IANA zone: the one its rides, trips and posts fall back on when no place locates them. Administrators change it through TeamRequest.timezone.
@override final  String timezone;
/// Whether any domain user can join this team freely. Only meaningful for a public or unlisted team; set by the team's admins through TeamRequest.joinable.
@override final  bool joinable;
/// Team creation timestamp
@override final  String createdAt;
/// What the caller may create in the team, or change of it: role and scopes of the token crossed by the server. An application reads this, not role, to know which of its calls would be accepted.
@override final  TeamPermissionsDto permissions;
/// Number of team members
@override final  int memberCount;
/// Rides of this team dated in the future that the caller may open. Follows the same visibility rules as the ride listing, so it never announces more than the caller can actually see.
@override final  int upcomingRideCount;
/// Routes of this team the caller may open, under the same visibility rules as the route listing.
@override final  int routeCount;
/// Published posts of this team dated within the last 7 days (and not in the future) that the caller may open, under the same visibility rules as the post listing. Feeds the activity line of a member's team card. 0 when posts are disabled.
@override final  int recentPostCount;
/// Trips of this team starting in the future that the caller may open, under the same visibility rules as the trip listing. 0 when trips are disabled.
@override final  int upcomingTripCount;
/// Members per role. Only for the team's administrators (platform admins included): null for everyone else, and in the team listings.
@override final  MemberCountByRoleDto? memberCountByRole;
/// Current user's role (null if not a member). The real membership, platform admins included: their extra rights come from the platform role of /api/me, not from this field.
@override final  String? role;
/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@override@Deprecated('This is marked as deprecated') final  bool? enableRoutePlanner;
/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@override@Deprecated('This is marked as deprecated') final  bool? addMemberAllowed;
/// Team location coordinates [longitude, latitude]
@override final  TeamDetailDtoGeometry? geometry;
/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@override@Deprecated('This is marked as deprecated') final  bool? visibilityEditable;
/// Additional team pages
 final  List<TeamPageSummaryDto>? _pages;
/// Additional team pages
@override List<TeamPageSummaryDto>? get pages {
  final value = _pages;
  if (value == null) return null;
  if (_pages is EqualUnmodifiableListView) return _pages;
  // ignore: implicit_dynamic_type
  return EqualUnmodifiableListView(value);
}

/// URL template of the team's logo, when it has one. Same picture as about.assets.logo, hoisted so a card does not have to walk the asset inventory to find it. Opaque URL: may carry a query string; substitute {size} only.
@override final  String? logoUrl;
/// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
@override@Deprecated('This is marked as deprecated') final  bool? publicContentAllowed;
/// Plain-text opening of the about page, flattened and cut on a word boundary at about 200 characters. Null when the about page holds no text. Lets a team card render its two lines without parsing the markdown client-side.
@override final  String? excerpt;
/// The most members the team may hold, pending invitations included; null when unlimited. Compare with memberCount.
@override final  int? memberLimit;
/// Where the team's route planner quota stands this month: the saves of a track drawn on the map, against the plan's limit (null when unlimited). Only for a caller who may create routes in the team, and only when one team is read: null for everyone else and in the team listings. Clients show no counter; they close « draw on the map » when used >= limit already.
@override final  PlannerQuotaDto? plannerQuota;
/// Default start place of a new ride. Places are organizer-only data: filled only when one team is read by someone who may list its places, null for everyone else and in the team listings.
@override final  PlaceDetailDto? defaultStartPlace;
/// Default end place of a new ride. Same visibility rule as defaultStartPlace.
@override final  PlaceDetailDto? defaultEndPlace;
/// Where the caller's own request to join stands, for a signed-in non-member: PENDING, or DECLINED with the date from which they may ask again. Null otherwise. Read on a single team only. Since 23.4.0
@override final  JoinRequestDto? joinRequest;

/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override @JsonKey(includeFromJson: false, includeToJson: false)
@pragma('vm:prefer-inline')
_$TeamDetailDtoCopyWith<_TeamDetailDto> get copyWith => __$TeamDetailDtoCopyWithImpl<_TeamDetailDto>(this, _$identity);

@override
Map<String, dynamic> toJson() {
  return _$TeamDetailDtoToJson(this, );
}

@override
bool operator ==(Object other) {
    return identical(this, other) || (other.runtimeType == runtimeType&&other is _TeamDetailDto&&(identical(other.enableGroupCapacity, enableGroupCapacity) || other.enableGroupCapacity == enableGroupCapacity)&&(identical(other.name, name) || other.name == name)&&(identical(other.slug, slug) || other.slug == slug)&&(identical(other.about, about) || other.about == about)&&(identical(other.tier, tier) || other.tier == tier)&&(identical(other.defaultContentVisibility, defaultContentVisibility) || other.defaultContentVisibility == defaultContentVisibility)&&(identical(other.allowedContentVisibilities, allowedContentVisibilities) || other.allowedContentVisibilities == allowedContentVisibilities)&&(identical(other.visibility, visibility) || other.visibility == visibility)&&(identical(other.enableTrips, enableTrips) || other.enableTrips == enableTrips)&&(identical(other.enableAds, enableAds) || other.enableAds == enableAds)&&(identical(other.enablePosts, enablePosts) || other.enablePosts == enablePosts)&&(identical(other.enableRides, enableRides) || other.enableRides == enableRides)&&(identical(other.enableRoutes, enableRoutes) || other.enableRoutes == enableRoutes)&&(identical(other.enableMemberDirectory, enableMemberDirectory) || other.enableMemberDirectory == enableMemberDirectory)&&(identical(other.id, id) || other.id == id)&&(identical(other.enableGroupLeader, enableGroupLeader) || other.enableGroupLeader == enableGroupLeader)&&(identical(other.enableRideStories, enableRideStories) || other.enableRideStories == enableRideStories)&&(identical(other.messagingEnabled, messagingEnabled) || other.messagingEnabled == messagingEnabled)&&(identical(other.enableRollCall, enableRollCall) || other.enableRollCall == enableRollCall)&&(identical(other.postsAsTeamByDefault, postsAsTeamByDefault) || other.postsAsTeamByDefault == postsAsTeamByDefault)&&(identical(other.timezone, timezone) || other.timezone == timezone)&&(identical(other.joinable, joinable) || other.joinable == joinable)&&(identical(other.createdAt, createdAt) || other.createdAt == createdAt)&&(identical(other.permissions, permissions) || other.permissions == permissions)&&(identical(other.memberCount, memberCount) || other.memberCount == memberCount)&&(identical(other.upcomingRideCount, upcomingRideCount) || other.upcomingRideCount == upcomingRideCount)&&(identical(other.routeCount, routeCount) || other.routeCount == routeCount)&&(identical(other.recentPostCount, recentPostCount) || other.recentPostCount == recentPostCount)&&(identical(other.upcomingTripCount, upcomingTripCount) || other.upcomingTripCount == upcomingTripCount)&&(identical(other.memberCountByRole, memberCountByRole) || other.memberCountByRole == memberCountByRole)&&(identical(other.role, role) || other.role == role)&&(identical(other.enableRoutePlanner, enableRoutePlanner) || other.enableRoutePlanner == enableRoutePlanner)&&(identical(other.addMemberAllowed, addMemberAllowed) || other.addMemberAllowed == addMemberAllowed)&&(identical(other.geometry, geometry) || other.geometry == geometry)&&(identical(other.visibilityEditable, visibilityEditable) || other.visibilityEditable == visibilityEditable)&&const DeepCollectionEquality().equals(other.pages, _pages)&&(identical(other.logoUrl, logoUrl) || other.logoUrl == logoUrl)&&(identical(other.publicContentAllowed, publicContentAllowed) || other.publicContentAllowed == publicContentAllowed)&&(identical(other.excerpt, excerpt) || other.excerpt == excerpt)&&(identical(other.memberLimit, memberLimit) || other.memberLimit == memberLimit)&&(identical(other.plannerQuota, plannerQuota) || other.plannerQuota == plannerQuota)&&(identical(other.defaultStartPlace, defaultStartPlace) || other.defaultStartPlace == defaultStartPlace)&&(identical(other.defaultEndPlace, defaultEndPlace) || other.defaultEndPlace == defaultEndPlace)&&(identical(other.joinRequest, joinRequest) || other.joinRequest == joinRequest));
}

@JsonKey(includeFromJson: false, includeToJson: false)
@override
int get hashCode {
    return Object.hashAll([runtimeType,enableGroupCapacity,name,slug,about,tier,defaultContentVisibility,allowedContentVisibilities,visibility,enableTrips,enableAds,enablePosts,enableRides,enableRoutes,enableMemberDirectory,id,enableGroupLeader,enableRideStories,messagingEnabled,enableRollCall,postsAsTeamByDefault,timezone,joinable,createdAt,permissions,memberCount,upcomingRideCount,routeCount,recentPostCount,upcomingTripCount,memberCountByRole,role,enableRoutePlanner,addMemberAllowed,geometry,visibilityEditable,const DeepCollectionEquality().hash(_pages),logoUrl,publicContentAllowed,excerpt,memberLimit,plannerQuota,defaultStartPlace,defaultEndPlace,joinRequest]);
}

@override
String toString() {
    return 'TeamDetailDto(enableGroupCapacity: $enableGroupCapacity, name: $name, slug: $slug, about: $about, tier: $tier, defaultContentVisibility: $defaultContentVisibility, allowedContentVisibilities: $allowedContentVisibilities, visibility: $visibility, enableTrips: $enableTrips, enableAds: $enableAds, enablePosts: $enablePosts, enableRides: $enableRides, enableRoutes: $enableRoutes, enableMemberDirectory: $enableMemberDirectory, id: $id, enableGroupLeader: $enableGroupLeader, enableRideStories: $enableRideStories, messagingEnabled: $messagingEnabled, enableRollCall: $enableRollCall, postsAsTeamByDefault: $postsAsTeamByDefault, timezone: $timezone, joinable: $joinable, createdAt: $createdAt, permissions: $permissions, memberCount: $memberCount, upcomingRideCount: $upcomingRideCount, routeCount: $routeCount, recentPostCount: $recentPostCount, upcomingTripCount: $upcomingTripCount, memberCountByRole: $memberCountByRole, role: $role, enableRoutePlanner: $enableRoutePlanner, addMemberAllowed: $addMemberAllowed, geometry: $geometry, visibilityEditable: $visibilityEditable, pages: $pages, logoUrl: $logoUrl, publicContentAllowed: $publicContentAllowed, excerpt: $excerpt, memberLimit: $memberLimit, plannerQuota: $plannerQuota, defaultStartPlace: $defaultStartPlace, defaultEndPlace: $defaultEndPlace, joinRequest: $joinRequest)';
}


}

/// @nodoc
abstract mixin class _$TeamDetailDtoCopyWith<$Res> implements $TeamDetailDtoCopyWith<$Res> {
  factory _$TeamDetailDtoCopyWith(_TeamDetailDto value, $Res Function(_TeamDetailDto) _then) = __$TeamDetailDtoCopyWithImpl;
@override @useResult
$Res call({
 bool enableGroupCapacity, String name, String slug, MediaDto about, String tier, String defaultContentVisibility, ContentVisibilitiesDto allowedContentVisibilities, String visibility, bool enableTrips, bool enableAds, bool enablePosts, bool enableRides, bool enableRoutes, bool enableMemberDirectory, String id, bool enableGroupLeader, bool enableRideStories, bool messagingEnabled, bool enableRollCall, bool postsAsTeamByDefault, String timezone, bool joinable, String createdAt, TeamPermissionsDto permissions, int memberCount, int upcomingRideCount, int routeCount, int recentPostCount, int upcomingTripCount, MemberCountByRoleDto? memberCountByRole, String? role,@Deprecated('This is marked as deprecated') bool? enableRoutePlanner,@Deprecated('This is marked as deprecated') bool? addMemberAllowed, TeamDetailDtoGeometry? geometry,@Deprecated('This is marked as deprecated') bool? visibilityEditable, List<TeamPageSummaryDto>? pages, String? logoUrl,@Deprecated('This is marked as deprecated') bool? publicContentAllowed, String? excerpt, int? memberLimit, PlannerQuotaDto? plannerQuota, PlaceDetailDto? defaultStartPlace, PlaceDetailDto? defaultEndPlace, JoinRequestDto? joinRequest
});


@override $MediaDtoCopyWith<$Res> get about;@override $ContentVisibilitiesDtoCopyWith<$Res> get allowedContentVisibilities;@override $TeamPermissionsDtoCopyWith<$Res> get permissions;@override $MemberCountByRoleDtoCopyWith<$Res>? get memberCountByRole;@override $TeamDetailDtoGeometryCopyWith<$Res>? get geometry;@override $PlannerQuotaDtoCopyWith<$Res>? get plannerQuota;@override $PlaceDetailDtoCopyWith<$Res>? get defaultStartPlace;@override $PlaceDetailDtoCopyWith<$Res>? get defaultEndPlace;@override $JoinRequestDtoCopyWith<$Res>? get joinRequest;

}
/// @nodoc
class __$TeamDetailDtoCopyWithImpl<$Res>
    implements _$TeamDetailDtoCopyWith<$Res> {
  __$TeamDetailDtoCopyWithImpl(this._self, this._then);

  final _TeamDetailDto _self;
  final $Res Function(_TeamDetailDto) _then;

/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override @pragma('vm:prefer-inline') $Res call({Object? enableGroupCapacity = null,Object? name = null,Object? slug = null,Object? about = null,Object? tier = null,Object? defaultContentVisibility = null,Object? allowedContentVisibilities = null,Object? visibility = null,Object? enableTrips = null,Object? enableAds = null,Object? enablePosts = null,Object? enableRides = null,Object? enableRoutes = null,Object? enableMemberDirectory = null,Object? id = null,Object? enableGroupLeader = null,Object? enableRideStories = null,Object? messagingEnabled = null,Object? enableRollCall = null,Object? postsAsTeamByDefault = null,Object? timezone = null,Object? joinable = null,Object? createdAt = null,Object? permissions = null,Object? memberCount = null,Object? upcomingRideCount = null,Object? routeCount = null,Object? recentPostCount = null,Object? upcomingTripCount = null,Object? memberCountByRole = freezed,Object? role = freezed,Object? enableRoutePlanner = freezed,Object? addMemberAllowed = freezed,Object? geometry = freezed,Object? visibilityEditable = freezed,Object? pages = freezed,Object? logoUrl = freezed,Object? publicContentAllowed = freezed,Object? excerpt = freezed,Object? memberLimit = freezed,Object? plannerQuota = freezed,Object? defaultStartPlace = freezed,Object? defaultEndPlace = freezed,Object? joinRequest = freezed,}) {
  return _then(_TeamDetailDto(
enableGroupCapacity: null == enableGroupCapacity ? _self.enableGroupCapacity : enableGroupCapacity // ignore: cast_nullable_to_non_nullable
as bool,name: null == name ? _self.name : name // ignore: cast_nullable_to_non_nullable
as String,slug: null == slug ? _self.slug : slug // ignore: cast_nullable_to_non_nullable
as String,about: null == about ? _self.about : about // ignore: cast_nullable_to_non_nullable
as MediaDto,tier: null == tier ? _self.tier : tier // ignore: cast_nullable_to_non_nullable
as String,defaultContentVisibility: null == defaultContentVisibility ? _self.defaultContentVisibility : defaultContentVisibility // ignore: cast_nullable_to_non_nullable
as String,allowedContentVisibilities: null == allowedContentVisibilities ? _self.allowedContentVisibilities : allowedContentVisibilities // ignore: cast_nullable_to_non_nullable
as ContentVisibilitiesDto,visibility: null == visibility ? _self.visibility : visibility // ignore: cast_nullable_to_non_nullable
as String,enableTrips: null == enableTrips ? _self.enableTrips : enableTrips // ignore: cast_nullable_to_non_nullable
as bool,enableAds: null == enableAds ? _self.enableAds : enableAds // ignore: cast_nullable_to_non_nullable
as bool,enablePosts: null == enablePosts ? _self.enablePosts : enablePosts // ignore: cast_nullable_to_non_nullable
as bool,enableRides: null == enableRides ? _self.enableRides : enableRides // ignore: cast_nullable_to_non_nullable
as bool,enableRoutes: null == enableRoutes ? _self.enableRoutes : enableRoutes // ignore: cast_nullable_to_non_nullable
as bool,enableMemberDirectory: null == enableMemberDirectory ? _self.enableMemberDirectory : enableMemberDirectory // ignore: cast_nullable_to_non_nullable
as bool,id: null == id ? _self.id : id // ignore: cast_nullable_to_non_nullable
as String,enableGroupLeader: null == enableGroupLeader ? _self.enableGroupLeader : enableGroupLeader // ignore: cast_nullable_to_non_nullable
as bool,enableRideStories: null == enableRideStories ? _self.enableRideStories : enableRideStories // ignore: cast_nullable_to_non_nullable
as bool,messagingEnabled: null == messagingEnabled ? _self.messagingEnabled : messagingEnabled // ignore: cast_nullable_to_non_nullable
as bool,enableRollCall: null == enableRollCall ? _self.enableRollCall : enableRollCall // ignore: cast_nullable_to_non_nullable
as bool,postsAsTeamByDefault: null == postsAsTeamByDefault ? _self.postsAsTeamByDefault : postsAsTeamByDefault // ignore: cast_nullable_to_non_nullable
as bool,timezone: null == timezone ? _self.timezone : timezone // ignore: cast_nullable_to_non_nullable
as String,joinable: null == joinable ? _self.joinable : joinable // ignore: cast_nullable_to_non_nullable
as bool,createdAt: null == createdAt ? _self.createdAt : createdAt // ignore: cast_nullable_to_non_nullable
as String,permissions: null == permissions ? _self.permissions : permissions // ignore: cast_nullable_to_non_nullable
as TeamPermissionsDto,memberCount: null == memberCount ? _self.memberCount : memberCount // ignore: cast_nullable_to_non_nullable
as int,upcomingRideCount: null == upcomingRideCount ? _self.upcomingRideCount : upcomingRideCount // ignore: cast_nullable_to_non_nullable
as int,routeCount: null == routeCount ? _self.routeCount : routeCount // ignore: cast_nullable_to_non_nullable
as int,recentPostCount: null == recentPostCount ? _self.recentPostCount : recentPostCount // ignore: cast_nullable_to_non_nullable
as int,upcomingTripCount: null == upcomingTripCount ? _self.upcomingTripCount : upcomingTripCount // ignore: cast_nullable_to_non_nullable
as int,memberCountByRole: freezed == memberCountByRole ? _self.memberCountByRole : memberCountByRole // ignore: cast_nullable_to_non_nullable
as MemberCountByRoleDto?,role: freezed == role ? _self.role : role // ignore: cast_nullable_to_non_nullable
as String?,enableRoutePlanner: freezed == enableRoutePlanner ? _self.enableRoutePlanner : enableRoutePlanner // ignore: cast_nullable_to_non_nullable
as bool?,addMemberAllowed: freezed == addMemberAllowed ? _self.addMemberAllowed : addMemberAllowed // ignore: cast_nullable_to_non_nullable
as bool?,geometry: freezed == geometry ? _self.geometry : geometry // ignore: cast_nullable_to_non_nullable
as TeamDetailDtoGeometry?,visibilityEditable: freezed == visibilityEditable ? _self.visibilityEditable : visibilityEditable // ignore: cast_nullable_to_non_nullable
as bool?,pages: freezed == pages ? _self._pages : pages // ignore: cast_nullable_to_non_nullable
as List<TeamPageSummaryDto>?,logoUrl: freezed == logoUrl ? _self.logoUrl : logoUrl // ignore: cast_nullable_to_non_nullable
as String?,publicContentAllowed: freezed == publicContentAllowed ? _self.publicContentAllowed : publicContentAllowed // ignore: cast_nullable_to_non_nullable
as bool?,excerpt: freezed == excerpt ? _self.excerpt : excerpt // ignore: cast_nullable_to_non_nullable
as String?,memberLimit: freezed == memberLimit ? _self.memberLimit : memberLimit // ignore: cast_nullable_to_non_nullable
as int?,plannerQuota: freezed == plannerQuota ? _self.plannerQuota : plannerQuota // ignore: cast_nullable_to_non_nullable
as PlannerQuotaDto?,defaultStartPlace: freezed == defaultStartPlace ? _self.defaultStartPlace : defaultStartPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,defaultEndPlace: freezed == defaultEndPlace ? _self.defaultEndPlace : defaultEndPlace // ignore: cast_nullable_to_non_nullable
as PlaceDetailDto?,joinRequest: freezed == joinRequest ? _self.joinRequest : joinRequest // ignore: cast_nullable_to_non_nullable
as JoinRequestDto?,
  ));
}

/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MediaDtoCopyWith<$Res> get about {
  
  return $MediaDtoCopyWith<$Res>(_self.about, (value) {
    return _then(_self.copyWith(about: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$ContentVisibilitiesDtoCopyWith<$Res> get allowedContentVisibilities {
  
  return $ContentVisibilitiesDtoCopyWith<$Res>(_self.allowedContentVisibilities, (value) {
    return _then(_self.copyWith(allowedContentVisibilities: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamPermissionsDtoCopyWith<$Res> get permissions {
  
  return $TeamPermissionsDtoCopyWith<$Res>(_self.permissions, (value) {
    return _then(_self.copyWith(permissions: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$MemberCountByRoleDtoCopyWith<$Res>? get memberCountByRole {
    if (_self.memberCountByRole == null) {
    return null;
  }

  return $MemberCountByRoleDtoCopyWith<$Res>(_self.memberCountByRole!, (value) {
    return _then(_self.copyWith(memberCountByRole: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$TeamDetailDtoGeometryCopyWith<$Res>? get geometry {
    if (_self.geometry == null) {
    return null;
  }

  return $TeamDetailDtoGeometryCopyWith<$Res>(_self.geometry!, (value) {
    return _then(_self.copyWith(geometry: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlannerQuotaDtoCopyWith<$Res>? get plannerQuota {
    if (_self.plannerQuota == null) {
    return null;
  }

  return $PlannerQuotaDtoCopyWith<$Res>(_self.plannerQuota!, (value) {
    return _then(_self.copyWith(plannerQuota: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get defaultStartPlace {
    if (_self.defaultStartPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.defaultStartPlace!, (value) {
    return _then(_self.copyWith(defaultStartPlace: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$PlaceDetailDtoCopyWith<$Res>? get defaultEndPlace {
    if (_self.defaultEndPlace == null) {
    return null;
  }

  return $PlaceDetailDtoCopyWith<$Res>(_self.defaultEndPlace!, (value) {
    return _then(_self.copyWith(defaultEndPlace: value));
  });
}/// Create a copy of TeamDetailDto
/// with the given fields replaced by the non-null parameter values.
@override
@pragma('vm:prefer-inline')
$JoinRequestDtoCopyWith<$Res>? get joinRequest {
    if (_self.joinRequest == null) {
    return null;
  }

  return $JoinRequestDtoCopyWith<$Res>(_self.joinRequest!, (value) {
    return _then(_self.copyWith(joinRequest: value));
  });
}
}

// dart format on

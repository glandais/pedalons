// coverage:ignore-file
// GENERATED CODE - DO NOT MODIFY BY HAND
// ignore_for_file: type=lint, unused_import, invalid_annotation_target, unnecessary_import

import 'package:freezed_annotation/freezed_annotation.dart';

import 'content_visibilities_dto.dart';
import 'instant.dart';
import 'join_request_dto.dart';
import 'media_dto.dart';
import 'member_count_by_role_dto.dart';
import 'place_detail_dto.dart';
import 'planner_quota_dto.dart';
import 'team_detail_dto_geometry.dart';
import 'team_page_summary_dto.dart';
import 'team_permissions_dto.dart';
import 'team_role.dart';
import 'team_tier.dart';
import 'visibility.dart';

part 'team_detail_dto.freezed.dart';
part 'team_detail_dto.g.dart';

/// Detailed team information
@Freezed()
abstract class TeamDetailDto with _$TeamDetailDto {
  const factory TeamDetailDto({
    /// Whether ride groups carry a maximum size. Clients hide the size field when false; the ride DTOs then carry null maxParticipants and false full. Only the team's administrators change it (PUT /teams/{slug}).
    required bool enableGroupCapacity,

    /// Team name
    required String name,

    /// Team URL slug
    required String slug,

    /// About page content
    required MediaDto about,

    /// The team's plan, set by a platform admin only. FREE caps the members and the route planner saves, UNLOCKED lifts both caps.
    required String tier,

    /// The visibility a creation form starts from: the team's own, so TEAM for a private team. Not for ads, which are always TEAM.
    required String defaultContentVisibility,

    /// The visibilities the team accepts for each type of content: what a creation form offers. The same for every caller who may read the team — the server still decides who may write. Every team, private included, may publish as TEAM, PUBLIC_UNLISTED or PUBLIC (in a private team the last two mean readable by link only); ads stay TEAM.
    required ContentVisibilitiesDto allowedContentVisibilities,

    /// Whether the team is public
    required String visibility,

    /// Trips enabled
    required bool enableTrips,

    /// Ads enabled
    required bool enableAds,

    /// Posts enabled
    required bool enablePosts,

    /// Rides enabled
    required bool enableRides,

    /// Routes enabled
    required bool enableRoutes,

    /// Whether the member directory is readable by every member and not just by administrators. Clients use it to decide whether to offer the directory at all: an entry that always leads to a 403 is worse than no entry. Organisers see the directory whatever its value, but only get each member's role and join date when it is true.
    required bool enableMemberDirectory,

    /// Team ID (TSID)
    required String id,

    /// Whether a ride group may have a capitaine. Clients hide the capitaine picker when false; RideGroupDto.leader is then null. Only the team's administrators change it (PUT /teams/{slug}).
    required bool enableGroupLeader,

    /// Whether captains and organizers may tell, after a ride, who came and how it went. Clients hide the after-ride section when false. Since 23.5.0
    required bool enableRideStories,

    /// Whether the team's rides have discussions, and their groups channels, instead of comments. Set by the platform's administrators. Since 23.8.0
    required bool messagingEnabled,

    /// Whether captains and organizers may tick, at the start of a ride, who is there. Since 23.6.0
    required bool enableRollCall,

    /// Whether a new post starts signed by the team rather than by its author — the initial value of the editor's « on behalf of the team » box.
    required bool postsAsTeamByDefault,

    /// The team's IANA zone: the one its rides, trips and posts fall back on when no place locates them. Administrators change it through TeamRequest.timezone.
    required String timezone,

    /// Whether any domain user can join this team freely. Only meaningful for a public or unlisted team; set by the team's admins through TeamRequest.joinable.
    required bool joinable,

    /// Team creation timestamp
    required String createdAt,

    /// What the caller may create in the team, or change of it: role and scopes of the token crossed by the server. An application reads this, not role, to know which of its calls would be accepted.
    required TeamPermissionsDto permissions,

    /// Number of team members
    required int memberCount,

    /// Rides of this team dated in the future that the caller may open. Follows the same visibility rules as the ride listing, so it never announces more than the caller can actually see.
    required int upcomingRideCount,

    /// Routes of this team the caller may open, under the same visibility rules as the route listing.
    required int routeCount,

    /// Published posts of this team dated within the last 7 days (and not in the future) that the caller may open, under the same visibility rules as the post listing. Feeds the activity line of a member's team card. 0 when posts are disabled.
    required int recentPostCount,

    /// Trips of this team starting in the future that the caller may open, under the same visibility rules as the trip listing. 0 when trips are disabled.
    required int upcomingTripCount,

    /// Members per role. Only for the team's administrators (platform admins included): null for everyone else, and in the team listings.
    MemberCountByRoleDto? memberCountByRole,

    /// Current user's role (null if not a member). The real membership, platform admins included: their extra rights come from the platform role of /api/me, not from this field.
    String? role,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? enableRoutePlanner,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? addMemberAllowed,

    /// Team location coordinates [longitude, latitude]
    TeamDetailDtoGeometry? geometry,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? visibilityEditable,

    /// Additional team pages
    List<TeamPageSummaryDto>? pages,

    /// URL template of the team's logo, when it has one. Same picture as about.assets.logo, hoisted so a card does not have to walk the asset inventory to find it. Opaque URL: may carry a query string; substitute {size} only.
    String? logoUrl,

    /// Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
    @Deprecated('This is marked as deprecated') bool? publicContentAllowed,

    /// Plain-text opening of the about page, flattened and cut on a word boundary at about 200 characters. Null when the about page holds no text. Lets a team card render its two lines without parsing the markdown client-side.
    String? excerpt,

    /// The most members the team may hold, pending invitations included; null when unlimited. Compare with memberCount.
    int? memberLimit,

    /// Where the team's route planner quota stands this month: the saves of a track drawn on the map, against the plan's limit (null when unlimited). Only for a caller who may create routes in the team, and only when one team is read: null for everyone else and in the team listings. Clients show no counter; they close « draw on the map » when used >= limit already.
    PlannerQuotaDto? plannerQuota,

    /// Default start place of a new ride. Places are organizer-only data: filled only when one team is read by someone who may list its places, null for everyone else and in the team listings.
    PlaceDetailDto? defaultStartPlace,

    /// Default end place of a new ride. Same visibility rule as defaultStartPlace.
    PlaceDetailDto? defaultEndPlace,

    /// Where the caller's own request to join stands, for a signed-in non-member: PENDING, or DECLINED with the date from which they may ask again. Null otherwise. Read on a single team only. Since 23.4.0
    JoinRequestDto? joinRequest,
  }) = _TeamDetailDto;

  factory TeamDetailDto.fromJson(Map<String, Object?> json) =>
      _$TeamDetailDtoFromJson(json);
}

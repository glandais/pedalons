import type { ContentVisibilitiesDto } from './contentVisibilitiesDto.ts'
import type { Instant } from './instant.ts'
import type { JoinRequestDto } from './joinRequestDto.ts'
import type { MediaDto } from './mediaDto.ts'
import type { MemberCountByRoleDto } from './memberCountByRoleDto.ts'
import type { PlaceDetailDto } from './placeDetailDto.ts'
import type { PlannerQuotaDto } from './plannerQuotaDto.ts'
import type { TeamDetailDtoGeometry } from './teamDetailDtoGeometry.ts'
import type { TeamPageSummaryDto } from './teamPageSummaryDto.ts'
import type { TeamPermissionsDto } from './teamPermissionsDto.ts'
import type { TeamRole } from './teamRole.ts'
import type { TeamTier } from './teamTier.ts'
import type { Visibility } from './visibility.ts'

/**
 * Detailed team information
 */
export interface TeamDetailDto {
  /** Team ID (TSID) */
  id: string
  /** Team name */
  name: string
  /** Team URL slug */
  slug: string
  /** About page content */
  about: MediaDto
  /** Plain-text opening of the about page, flattened and cut on a word boundary at about 200 characters. Null when the about page holds no text. Lets a team card render its two lines without parsing the markdown client-side. */
  excerpt?: string
  /** URL template of the team's logo, when it has one. Same picture as about.assets.logo, hoisted so a card does not have to walk the asset inventory to find it. Opaque URL: may carry a query string; substitute {size} only. */
  logoUrl?: string
  /** Additional team pages */
  pages?: TeamPageSummaryDto[]
  /** Whether the team is public */
  visibility: Visibility
  /** Trips enabled */
  enableTrips: boolean
  /** Ads enabled */
  enableAds: boolean
  /** Posts enabled */
  enablePosts: boolean
  /** Rides enabled */
  enableRides: boolean
  /** Routes enabled */
  enableRoutes: boolean
  /** Whether the member directory is readable by every member and not just by administrators. Clients use it to decide whether to offer the directory at all: an entry that always leads to a 403 is worse than no entry. Organisers see the directory whatever its value, but only get each member's role and join date when it is true. */
  enableMemberDirectory: boolean
  /** Whether ride groups carry a maximum size. Clients hide the size field when false; the ride DTOs then carry null maxParticipants and false full. Only the team's administrators change it (PUT /teams/{slug}). */
  enableGroupCapacity: boolean
  /** Whether a ride group may have a capitaine. Clients hide the capitaine picker when false; RideGroupDto.leader is then null. Only the team's administrators change it (PUT /teams/{slug}). */
  enableGroupLeader: boolean
  /** Whether captains and organizers may tell, after a ride, who came and how it went. Clients hide the after-ride section when false. Since 23.5.0 */
  enableRideStories: boolean
  /** Whether the team's rides have discussions, and their groups channels, instead of comments. Set by the platform's administrators. Since 23.8.0 */
  messagingEnabled: boolean
  /** Whether captains and organizers may tick, at the start of a ride, who is there. Since 23.6.0 */
  enableRollCall: boolean
  /** Whether a new post starts signed by the team rather than by its author — the initial value of the editor's « on behalf of the team » box. */
  postsAsTeamByDefault: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  visibilityEditable?: boolean
  /** Whether any domain user can join this team freely. Only meaningful for a public or unlisted team; set by the team's admins through TeamRequest.joinable. */
  joinable: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  addMemberAllowed?: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  enableRoutePlanner?: boolean
  /** Number of team members */
  memberCount: number
  /** Rides of this team dated in the future that the caller may open. Follows the same visibility rules as the ride listing, so it never announces more than the caller can actually see. */
  upcomingRideCount: number
  /** Routes of this team the caller may open, under the same visibility rules as the route listing. */
  routeCount: number
  /** Trips of this team starting in the future that the caller may open, under the same visibility rules as the trip listing. 0 when trips are disabled. */
  upcomingTripCount: number
  /** Published posts of this team dated within the last 7 days (and not in the future) that the caller may open, under the same visibility rules as the post listing. Feeds the activity line of a member's team card. 0 when posts are disabled. */
  recentPostCount: number
  /** Members per role. Only for the team's administrators (platform admins included): null for everyone else, and in the team listings. */
  memberCountByRole?: MemberCountByRoleDto
  /** Current user's role (null if not a member). The real membership, platform admins included: their extra rights come from the platform role of /api/me, not from this field. */
  role?: TeamRole
  /** What the caller may create in the team, or change of it: role and scopes of the token crossed by the server. An application reads this, not role, to know which of its calls would be accepted. */
  permissions: TeamPermissionsDto
  /** Team creation timestamp */
  createdAt: Instant
  /** Team location coordinates [longitude, latitude] */
  geometry?: TeamDetailDtoGeometry
  /** The team's IANA zone: the one its rides, trips and posts fall back on when no place locates them. Administrators change it through TeamRequest.timezone. */
  timezone: string
  /** The visibilities the team accepts for each type of content: what a creation form offers. The same for every caller who may read the team — the server still decides who may write. Every team, private included, may publish as TEAM, PUBLIC_UNLISTED or PUBLIC (in a private team the last two mean readable by link only); ads stay TEAM. */
  allowedContentVisibilities: ContentVisibilitiesDto
  /** The visibility a creation form starts from: the team's own, so TEAM for a private team. Not for ads, which are always TEAM. */
  defaultContentVisibility: Visibility
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  publicContentAllowed?: boolean
  /** The team's plan, set by a platform admin only. FREE caps the members and the route planner saves, UNLOCKED lifts both caps. */
  tier: TeamTier
  /** The most members the team may hold, pending invitations included; null when unlimited. Compare with memberCount. */
  memberLimit?: number
  /** Where the team's route planner quota stands this month: the saves of a track drawn on the map, against the plan's limit (null when unlimited). Only for a caller who may create routes in the team, and only when one team is read: null for everyone else and in the team listings. Clients show no counter; they close « draw on the map » when used >= limit already. */
  plannerQuota?: PlannerQuotaDto
  /** Default start place of a new ride. Places are organizer-only data: filled only when one team is read by someone who may list its places, null for everyone else and in the team listings. */
  defaultStartPlace?: PlaceDetailDto
  /** Default end place of a new ride. Same visibility rule as defaultStartPlace. */
  defaultEndPlace?: PlaceDetailDto
  /** Where the caller's own request to join stands, for a signed-in non-member: PENDING, or DECLINED with the date from which they may ask again. Null otherwise. Read on a single team only. Since 23.4.0 */
  joinRequest?: JoinRequestDto
}

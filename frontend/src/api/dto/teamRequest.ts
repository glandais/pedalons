import type { MediaDto } from './mediaDto.ts'
import type { TeamMeetingPlaceRequest } from './teamMeetingPlaceRequest.ts'
import type { TeamRequestGeometry } from './teamRequestGeometry.ts'
import type { Visibility } from './visibility.ts'

/**
 * Team creation request
 */
export interface TeamRequest {
  /**
   * Team name
   * @minLength 1
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** Media */
  media: MediaDto
  /** Team visibility. Any of the three, at creation and on update. Going private makes the team's public content team-only. */
  visibility: Visibility
  /** Trips enabled for team */
  enableTrips: boolean
  /** Ads enabled for team */
  enableAds: boolean
  /** Posts enabled for team */
  enablePosts: boolean
  /** Rides enabled for team */
  enableRides: boolean
  /** Routes enabled for team */
  enableRoutes: boolean
  /** Member directory readable by every member, not just administrators. Organisers always see the directory; what this flag adds for them is the role and join date of each member. */
  enableMemberDirectory: boolean
  /** Whether a new post starts signed by the team rather than by its author. Omitted: left as it is (on for a new team). */
  postsAsTeamByDefault?: boolean
  /** Team location coordinates [longitude, latitude] */
  geometry?: TeamRequestGeometry
  /**
   * The team's IANA zone (Europe/Paris): the one its rides, trips and posts fall back on when no place locates them. Validated against the JDK's timezone database, else 400 INVALID_TIMEZONE. Omitted: Europe/Paris on a creation, left as it is on an update. Changing it keeps the wall time of the upcoming rides, trips and posts that no place locates.
   * @maxLength 64
   */
  timezone?: string
  /** Whether anyone of the domain may join the team freely. Only meaningful for a public or unlisted team. Omitted: true on a creation, left as it is on an update. */
  joinable?: boolean
  /** Default start place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation. */
  defaultStartPlaceId?: string
  /** Default end place ID (TSID), a place of this team, else 404. Prefilled on a new ride. Null: none (on an update, clears it). Ignored on a creation. */
  defaultEndPlaceId?: string
  /** Whether ride groups carry a maximum size (GroupRequest.maxParticipants). Off: the size is hidden from every DTO, ignored on write (the stored values are kept) and never enforced. Omitted: true on a creation, left as it is on an update. */
  enableGroupCapacity?: boolean
  /** Whether a ride group may have a capitaine (GroupRequest.leaderId, RideGroupDto.leader). Off: hidden, ignored on write (the stored values are kept), the capitaine is not notified. Omitted: true on a creation, left as it is on an update. */
  enableGroupLeader?: boolean
  /** The team's meeting place, read on a creation only (ignored on an update). Creates a place of the team, usable as start and end, located at `geometry` of this request (without a position when it is absent), and sets it as the default start and end place. Null: no place is created. */
  meetingPlace?: TeamMeetingPlaceRequest
  /** Whether captains and organizers may tell, after a ride, who came and how it went. Off: the texts already written are hidden but kept. Omitted: true on a creation, left as it is on an update. Since 23.5.0 */
  enableRideStories?: boolean
  /** Whether captains and organizers may tick, at the start of a ride, who is there. Off: nothing shows; ticks already made are hidden, and still erased 30 days after the start. Omitted: false on a creation, left as it is on an update. Since 23.6.0 */
  enableRollCall?: boolean
}

import type { LocalTime } from './localTime.ts'
import type { Practice } from './practice.ts'

/**
 * Ride template group request
 */
export interface RideTemplateGroupRequest {
  /** Group ID (TSID) - only for updates */
  id?: string
  /**
   * Group name
   * @minLength 1
   * @maxLength 200
   * @pattern \S
   */
  name: string
  time?: LocalTime
  /** Average speed in km/h */
  averageSpeed?: number
  /** Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept. */
  maxParticipants?: number
  /** What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it. */
  practice?: Practice
  /** Slug of a route of this team, copied onto this group of the rides created from the template. Omitted or null: unchanged on an update, none for a new group. A deleted or unknown route is a 404; a TEAM route under a template that is not TEAM is refused with INCOMPATIBLE_VISIBILITY (see RideTemplateRequest.alignVisibility). */
  routeSlug?: string
  /** True: removes the group's route. With routeSlug: 400. Omitted, null or false: nothing is removed. */
  clearRoute?: boolean
  /** ID (TSID) of the member who leads this group, copied onto the rides created from the template. Must belong to the team, else 400 (RIDE_GROUP_LEADER_NOT_MEMBER). Omitted or null: unchanged on an update, none for a new group. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept. */
  leaderId?: string
  /** True: removes the group's leader. With leaderId: 400. Omitted, null or false: nothing is removed. Ignored when the team has no capitaines. */
  clearLeader?: boolean
}

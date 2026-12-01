import type { Instant } from './instant.ts'
import type { LocalTime } from './localTime.ts'

/**
 * One group of a ride, as a list row shows it: name, pace and fill. Same figures as the matching entry of the detail's groups, without the participants nor the leader.
 */
export interface RideGroupSummaryDto {
  /** Group ID (TSID) */
  id: string
  /** Group name */
  name: string
  /** Start time of the group, when it differs from the ride's */
  time?: LocalTime
  /** When the group leaves, as RideGroupDto.startAt. Replaces time, kept for the clients that still read it. */
  startAt: Instant
  /** Average speed in km/h */
  averageSpeed?: number
  /** Current number of participants */
  countParticipants: number
  /** Maximum participants, null when the group is uncapped or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity) */
  maxParticipants?: number
  /** Whether the group has reached maxParticipants. False when maxParticipants is not set or when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity). */
  full: boolean
  /** Slug of the group route, if it has one */
  routeSlug?: string
  /** Distance in meters of the group route, if it has one */
  distance?: number
  /** Total elevation gain in meters of the group route, if it has one */
  elevationGain?: number
  /** Sort order */
  sortOrder: number
}

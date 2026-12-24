import type { LocalTime } from './localTime.ts'
import type { Practice } from './practice.ts'

/**
 * Ride group creation request
 */
export interface GroupRequest {
  /** id */
  id?: string
  /**
   * Group name
   * @minLength 1
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** When the group leaves, as a wall time of the ride's zone. Null: it leaves with the ride. A time more than 12 h before the ride's is the next day (00:30 for a ride at 23:00). */
  time?: LocalTime
  /**
   * Average speed in km/h
   * @exclusiveMinimum 0
   */
  averageSpeed?: number
  /**
   * Maximum participants. Ignored when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity): the stored value is kept.
   * @exclusiveMinimum 0
   */
  maxParticipants?: number
  /** Route slug for this group */
  routeSlug?: string
  /** ID (TSID) of the member who leads this group. Must belong to the team owning the ride. Omit or send null for no designated leader — clients then show no leader at all rather than falling back on the ride's creator. Ignored when the team has no capitaines (TeamDetailDto.enableGroupLeader): the stored one is kept. */
  leaderId?: string
  /** What the group rides: ROAD, GRAVEL or MTB. Omit or send null for none — an update then clears it, like averageSpeed. */
  practice?: Practice
}

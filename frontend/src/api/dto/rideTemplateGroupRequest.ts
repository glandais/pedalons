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
}

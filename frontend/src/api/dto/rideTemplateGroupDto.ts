import type { LocalTime } from './localTime.ts'
import type { Practice } from './practice.ts'

/**
 * Ride template group information
 */
export interface RideTemplateGroupDto {
  /** Group ID (TSID) */
  id: string
  /** Group name */
  name: string
  time?: LocalTime
  /** Average speed in km/h */
  averageSpeed?: number
  /** Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity). */
  maxParticipants?: number
  /** Sort order */
  sortOrder: number
  /** What the group rides, when the organiser said so; absent otherwise. */
  practice?: Practice
}

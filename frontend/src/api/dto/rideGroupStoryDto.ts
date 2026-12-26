import type { RideStoryDto } from './rideStoryDto.ts'

/**
 * One group's place in what was written after a ride
 */
export interface RideGroupStoryDto {
  /** Group ID (TSID) */
  groupId: string
  /** Whether the caller may write this group's text */
  canEdit: boolean
  /** The text; null when nothing is written */
  story?: RideStoryDto
}

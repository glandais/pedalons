import type { RideGroupStoryDto } from './rideGroupStoryDto.ts'

/**
 * What was written after a ride, per group
 */
export interface RideStoriesResponse {
  /** The groups that have left and have a text the caller may read, or that the caller may write; in the ride's order. Empty when the team turned the feature off or the ride is not published. */
  groups: RideGroupStoryDto[]
}

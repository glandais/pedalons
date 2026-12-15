import type { RideDto } from './rideDto.ts'

/**
 * Rides created from a ride template
 */
export interface RideSeriesResponse {
  /** The rides created, in chronological order */
  rides: RideDto[]
}

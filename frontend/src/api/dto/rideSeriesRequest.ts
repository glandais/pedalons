import type { EventDateTime } from './eventDateTime.ts'

/**
 * Rides to create from a ride template, one per date
 */
export interface RideSeriesRequest {
  /**
   * The rides' dates, 1 to 26, all distinct, each a wall time without offset read in the ride's zone like RideRequest.dateTime. In any order: the rides are numbered in chronological order.
   * @minItems 1
   * @maxItems 26
   */
  dateTimes: EventDateTime[]
}

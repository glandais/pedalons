import type { EventDateTime } from './eventDateTime.ts'
import type { RideSeriesPublication } from './rideSeriesPublication.ts'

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
  /** When each ride publishes itself: daysBefore days before its date, at time, both in the ride's zone. The team is notified ride by ride, at that moment. A ride whose computed time is already past, or not before its first group leaves, stays a draft with no publishAt. Omitted: no ride is scheduled. */
  publication?: RideSeriesPublication
}

import type { LocalTime } from './localTime.ts'

/**
 * When each ride of a programme publishes itself, relative to its date
 */
export interface RideSeriesPublication {
  /**
   * Days before the ride's date, 0 to 30
   * @minimum 0
   * @maximum 30
   */
  daysBefore: number
  /** Wall time of the publication, in the ride's zone */
  time: LocalTime
}

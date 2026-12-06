import type { Instant } from './instant.ts'
import type { PublicationType } from './publicationType.ts'

/**
 * A ride or trip that still uses the route, deleted ones included
 */
export interface RouteInUseUsageDto {
  /** RIDE or TRIP; a stage is reported under its trip */
  type: PublicationType
  /** Ride or trip URL slug, in the route's team */
  slug: string
  /** Ride or trip name */
  name: string
  /** Name of the stage when the reference is a trip stage */
  stageName?: string
  /** The ride, trip or stage is in the trash */
  deleted: boolean
  /** Date and time of the ride or trip */
  dateTime: Instant
}

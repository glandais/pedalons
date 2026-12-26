import type { Instant } from './instant.ts'
import type { PublicationType } from './publicationType.ts'

/**
 * A ride or trip that uses a route
 */
export interface RouteUsageDto {
  /** Publication type (RIDE or TRIP) */
  type: PublicationType
  /** Publication URL slug */
  slug: string
  /** Publication name */
  name: string
  /** When the publication leaves: for a ride, the first departure of its groups, whatever route they ride (its own time without a group), as its card shows it; for a trip, TripDto.dateTime. */
  dateTime: Instant
  /** IANA zone of the publication, as RideDto.timezone / TripDto.timezone: dateTime and endDate are rendezvous in it. */
  timezone: string
  /** For a trip, the date of its last stage — the same value as TripDto.endDate. Null for a ride, and for a trip with no stage, which lasts a day. */
  endDate?: Instant
  /** Slug of the team owning the publication */
  teamSlug: string
  /** Whether the publication references the route directly (not only via a child): always false for a ride, which only uses routes through its groups */
  referencedDirectly: boolean
  /** Names of the ride groups or trip stages that reference the route, if any */
  viaChildNames: string[]
}

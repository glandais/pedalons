import type { GeoPoint } from './geoPoint.ts'
import type { Instant } from './instant.ts'
import type { RouteGeneratorCatalogEntryDto } from './routeGeneratorCatalogEntryDto.ts'
import type { RouteGeneratorType } from './routeGeneratorType.ts'

/**
 * The loops the route generator prepared during the night from the team's usual start: at most one per bearing, for one ride type and one distance band
 */
export interface RouteGeneratorCatalogResponse {
  /** The ride type served */
  type: RouteGeneratorType
  /** The distance band served, in kilometres: the one nearest the distance asked */
  distanceKm: number
  /** The team's usual start: its default start place, otherwise its location. Absent when it has neither */
  start?: GeoPoint
  /** When the oldest of the routes was prepared. Absent when nothing is prepared */
  preparedAt?: Instant
  /** The loops, by bearing from north clockwise; empty when nothing is prepared (the catalog is off, the start moved since the night, MTB, a new team) */
  routes: RouteGeneratorCatalogEntryDto[]
}

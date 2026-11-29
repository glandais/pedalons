import type { RouteDtoStartType } from './routeDtoStartType.ts'

/**
 * First point of the route
 */
export type RouteDtoStart = {
  type: RouteDtoStartType
  /** Coordinates [longitude, latitude] */
  coordinates: number[]
}

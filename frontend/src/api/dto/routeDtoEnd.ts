import type { RouteDtoEndType } from './routeDtoEndType.ts'

/**
 * Last point of the route
 */
export type RouteDtoEnd = {
  type: RouteDtoEndType
  /** Coordinates [longitude, latitude] */
  coordinates: number[]
}

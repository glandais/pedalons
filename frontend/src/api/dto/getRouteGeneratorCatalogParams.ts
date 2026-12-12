import type { RouteGeneratorType } from './routeGeneratorType.ts'

export type GetRouteGeneratorCatalogParams = {
  /** Wished distance in kilometres, 10 to 200, 50 by default */
  distanceKm?: number
  /** Ride type, ROAD by default */
  type?: RouteGeneratorType
}

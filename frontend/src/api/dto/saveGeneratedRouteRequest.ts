import type { RouteGeneratorRequest } from './routeGeneratorRequest.ts'
import type { SurfaceType } from './surfaceType.ts'
import type { Visibility } from './visibility.ts'

/**
 * Saves a proposal of the generator as a route: the server computes the proposals again
 */
export interface SaveGeneratedRouteRequest {
  /** The exact arguments given to generateRoutes */
  generation: RouteGeneratorRequest
  /**
   * The fingerprint of the chosen candidate, as the proposal gave it
   * @pattern [0-9a-f]{16}
   */
  fingerprint: string
  /**
   * Route name
   * @minLength 3
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** Visibility of the new route. Omitted: TEAM in a private team, PUBLIC_UNLISTED otherwise, never PUBLIC */
  visibility?: Visibility
  /** Surface type. Omitted: the generation's type, or the original's */
  surfaceType?: SurfaceType
}

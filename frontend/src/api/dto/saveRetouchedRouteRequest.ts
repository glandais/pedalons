import type { RouteRetouchRequest } from './routeRetouchRequest.ts'
import type { SurfaceType } from './surfaceType.ts'
import type { Visibility } from './visibility.ts'

/**
 * Saves a proposal of a retouch as a new route, a variant of the original
 */
export interface SaveRetouchedRouteRequest {
  /** The exact arguments given to retouchRoute */
  retouch: RouteRetouchRequest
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

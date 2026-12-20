import type { RouteRetouchEnd } from './routeRetouchEnd.ts'

/**
 * What to change in a saved route: exactly one of targetDistanceKm (aim at a total distance) and end (move the finish)
 */
export interface RouteRetouchRequest {
  /**
   * The total distance aimed at, in kilometres (not the change). The bounds of the field are the offer's (GET .../retouch): minDistanceKm to maxDistanceKm
   * @minimum 1
   * @maximum 1000
   */
  targetDistanceKm?: number
  /** The new finish */
  end?: RouteRetouchEnd
  /**
   * From the team's roads (0) to discovery (1); rounded to the hundredth by the engine. Absent: 0.25
   * @minimum 0
   * @maximum 1
   */
  discovery?: number
  /**
   * Varies the proposals: another seed, other routes. Not a guarantee of the same routes: gravel and mountain-bike proposals depend on a search limited in time and on the team's roads, prepared again every night. Absent: 0
   * @minimum 0
   */
  seed?: number
}

import type { RouteMatchTrack } from './routeMatchTrack.ts'

/**
 * Lines fitted on the road graph
 */
export interface RouteMatchResponse {
  /** One entry per requested line, in the same order */
  tracks: RouteMatchTrack[]
  /** True when the elevations of a track could not all be read from the elevation source */
  elevationFallback: boolean
}

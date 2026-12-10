import type { GeoPoint } from './geoPoint.ts'
import type { MediaDto } from './mediaDto.ts'
import type { PlannerState } from './plannerState.ts'
import type { RouteLineageRequest } from './routeLineageRequest.ts'
import type { RouteTakeOverRequest } from './routeTakeOverRequest.ts'
import type { SurfaceType } from './surfaceType.ts'
import type { Visibility } from './visibility.ts'
import type { WaypointRequest } from './waypointRequest.ts'

/**
 * Route update request
 */
export interface RouteRequest {
  /**
   * Route name
   * @minLength 3
   * @maxLength 200
   * @pattern \S
   */
  name: string
  /** Media */
  media: MediaDto
  /** Surface type */
  surfaceType: SurfaceType
  /** Whether the route is publicly visible */
  visibility: Visibility
  /**
   * Points from frontend routing
   * @maxItems 100000
   */
  points?: GeoPoint[]
  /** IDs (TSID) of the team's ROUTE tags the route carries, replacing the whole set — at most 10, each a tag of this team and of kind ROUTE, else 400 (TAG_INVALID, TOO_MANY_TAGS). An empty list removes them all. Omitted: none on a creation, left as they are on an update. */
  tagIds?: string[]
  /** Editing state of the planner; the server derives the track from it. Not with points (400 PLANNER_STATE_INVALID); a gpxFile wins over it */
  plannerState?: PlannerState
  /**
   * The complete list of the route's waypoints, replacing them. Omitted: they stay as they are (placed again on the new track when the track changes, and a new GPX file replaces the imported ones and keeps the author's). When present it wins over the waypoints of a GPX file sent with it
   * @maxItems 500
   */
  waypoints?: WaypointRequest[]
  /** Ne pas utiliser pour générer des parcours: the route's roads do not feed the team's route generator unless another route rides them. Omitted: false on a creation, left as it is on an update (clients older than 14.14.0 do not send it) */
  excludedFromGenerator?: boolean
  /** The route this one is a variant of, and the metres they share. Creation only: ignored on an update. The parent must be a route of the same team that the caller may read and that is not deleted, else 400 ROUTE_LINEAGE_INVALID. sharedM is read back capped at the route's distance (RouteDto.derivedFrom). Omitted: the route is a variant of none. */
  lineage?: RouteLineageRequest
  /** The new route is the realigned copy of takeOverVariants.fromRouteSlug: each listed route of the same team that is a variant of it and is not deleted becomes a variant of the new route, its shared length capped at keptM. Others are skipped, without error. Creation only: ignored on an update. */
  takeOverVariants?: RouteTakeOverRequest
}

import type { ClimbCategory } from './climbCategory.ts'
import type { ClimbNameSource } from './climbNameSource.ts'
import type { ClimbPartDto } from './climbPartDto.ts'

/**
 * Climb segment information
 */
export interface ClimbDto {
  /** Start distance from route start in meters */
  startDistance: number
  /** End distance from route start in meters */
  endDistance: number
  /** Elevation gain in meters */
  elevationGain: number
  /** Average gradient percentage */
  averageGradient: number
  /** Maximum gradient percentage: the steepest grade of the track within the climb, each read over about 300 m (150 m on either side), or the steepest of its parts when that is higher, as on a climb shorter than those 300 m */
  maxGradient: number
  /** Climb category (HC, 1, 2, 3, 4) */
  category?: ClimbCategory
  /** Gradient segments making up the climb */
  parts: ClimbPartDto[]
  /** Name of the climb: the route waypoint lying near its top (within 300 m), a SUMMIT one first; otherwise the OpenStreetMap pass, saddle or peak at its top, as named there, or a pass on the road within a kilometre ahead of the top and at its elevation; otherwise the town or village the climb ends in (within 300 m of the top, at its elevation), as "Côte de X" under 300 m of gain and "Montée de X" above (© OpenStreetMap contributors, ODbL). Null when none: clients then number the climb ("Climb N"). Never a hamlet, a ski resort or a place below or above the top. */
  name?: string
  /** Where name comes from: WAYPOINT, a point the route's author put near the top; OSM, the OpenStreetMap pass, saddle, peak, town or village at the top. Null when name is. */
  nameSource?: ClimbNameSource
}

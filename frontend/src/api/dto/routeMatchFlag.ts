import type { RouteMatchFlagKind } from './routeMatchFlagKind.ts'

/**
 * A stretch of a fitted line the engine points at. It carries its own geometry (line) because the track beside it is resampled and simplified afterwards: indices into the engine's polyline would no longer match its points.
 */
export interface RouteMatchFlag {
  kind: RouteMatchFlagKind
  /** Polyline (precision 6, latitude then longitude) of the flagged stretch, cut from the engine's polyline */
  line: string
  /** Length of the stretch in the fitted line, in metres */
  lengthM: number
  /** Metres added by the way round (DETOUR); for ON_FOOT, the detour that was avoided. Absent otherwise */
  addedM?: number
}

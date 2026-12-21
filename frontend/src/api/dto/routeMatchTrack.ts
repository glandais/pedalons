import type { GpxImportTrack } from './gpxImportTrack.ts'
import type { RouteMatchFlag } from './routeMatchFlag.ts'

/**
 * One fitted line
 */
export interface RouteMatchTrack {
  /** The fitted line processed with the FAST elevations, as an imported track: shape is the engine's raw geometry, so the editor loads it exactly like a GPX */
  track: GpxImportTrack
  /** The stretches the engine flags, in the order of the line */
  flags: RouteMatchFlag[]
}

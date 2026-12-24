import type { TrackSurface } from './trackSurface.ts'
import type { TrackTraffic } from './trackTraffic.ts'

/**
 * A stretch of a track with one surface class, in metres along the track (the M of its line). Two neighbours may share their class and differ by their traffic
 */
export interface SurfaceSpanDto {
  /** Start, metres along the track */
  from: number
  /** End, metres along the track */
  to: number
  surface: TrackSurface
  /** The motor traffic to expect, on a PAVED stretch only: deduced from the OpenStreetMap class of the road, never a count. Absent when unknown */
  traffic?: TrackTraffic
}

/**
 * The contour lines served as vector tiles
 */
export interface MapContoursDto {
  /** Absolute template of the vector tiles, with {z}, {x} and {y}. Their only layer is 'contours': one line per height, 'ele' in metres, 'level' 1 for a major line and 0 for a minor one. */
  tileUrl: string
  /** Shallowest zoom that has tiles */
  minZoom: number
  /** Deepest zoom that has tiles; a client enlarges them above it */
  maxZoom: number
  /** Credit to show while the lines are on, an HTML fragment with links */
  attribution: string
}

/**
 * The heights of `RouteMapView`, in a module of their own: the page reserves the view's room before
 * its chunk (MapLibre, Chart.js) is loaded (`DeferredMap`, docs/LEDGER_*.md WEB-96).
 */

/** The scale above the profile: fixed, so the profile under it keeps its size whatever the mode. */
export const TRACE_SCALE_HEIGHT = 40

/** Height of the profile strip under the map, the fullscreen view's. */
export const BELOW_PROFILE_HEIGHT = 160

/** The height of a map of `mapHeight` in its 1px frame, its profile (if any) laid over it. */
export function framedMapHeight(mapHeight: string): string {
  return `calc(${mapHeight} + 2px)`
}

/** The same with the scale and the profile in a strip under the map, behind a 1px line. */
export function framedMapWithProfileHeight(mapHeight: string): string {
  return `calc(${mapHeight} + ${TRACE_SCALE_HEIGHT + BELOW_PROFILE_HEIGHT + 3}px)`
}

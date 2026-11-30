import type { GeoPoint } from '@/api/dto'
import { distance } from '@/components/map/gradientColors'

/**
 * The gap between a ride's start/finish places and a route's start/end, shown as a non-blocking
 * notice when picking a route (docs/LEDGER_*.md WEB-232, plan §4.4 and §9).
 */

/**
 * Beyond this, a route's start or end is reported as away from the ride's places: 100 m, since the
 * form offers to move the end there (docs/LEDGER_*.md WEB-242; 500 m before).
 */
export const ROUTE_GAP_THRESHOLD_M = 100

/** A GeoJSON point (`[lon, lat]`) as a {@link GeoPoint}; undefined when absent or malformed. */
export function geoPointOf(
  point: { coordinates?: number[] } | null | undefined
): GeoPoint | undefined {
  const c = point?.coordinates
  if (!c || c.length < 2) return undefined
  const [lng, lat] = c
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return undefined
  return { lat, lng }
}

/** Great-circle distance in meters. */
export function metersBetween(a: GeoPoint, b: GeoPoint): number {
  return distance(a.lng, a.lat, b.lng, b.lat)
}

export interface RouteGap {
  /** Meters between the route's start and the ride's start, when over the threshold. */
  start?: number
  /** Meters between the route's end and the finish (the start for a loop), when over. */
  end?: number
  /** The ride has no finish place: the end was compared to the start. */
  endIsLoop: boolean
}

/**
 * The gaps over `thresholdM` (strictly), or undefined when there is none. Without a ride start nothing is checked; without a ride
 * finish the ride is a loop and the route's end is compared to the start.
 */
export function routeGap(
  ride: { start?: GeoPoint; end?: GeoPoint },
  route: { start?: GeoPoint; end?: GeoPoint },
  thresholdM = ROUTE_GAP_THRESHOLD_M
): RouteGap | undefined {
  if (!ride.start) return undefined
  const endIsLoop = !ride.end
  const target = ride.end ?? ride.start
  const start = route.start ? metersBetween(route.start, ride.start) : undefined
  const end = route.end ? metersBetween(route.end, target) : undefined
  const gap: RouteGap = { endIsLoop }
  if (start !== undefined && start > thresholdM) gap.start = start
  if (end !== undefined && end > thresholdM) gap.end = end
  return gap.start === undefined && gap.end === undefined ? undefined : gap
}

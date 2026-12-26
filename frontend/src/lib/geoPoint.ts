import type { GeoJsonPoint } from '@/api/dto'

/**
 * Whether two positions are exactly the same point. No tolerance on purpose: a position copied from
 * a place is copied as is, and a near match could give a point the name of the wrong place.
 */
export function sameCoordinates(a?: GeoJsonPoint | null, b?: GeoJsonPoint | null): boolean {
  const ca = a?.coordinates
  const cb = b?.coordinates
  return !!ca && !!cb && ca[0] === cb[0] && ca[1] === cb[1]
}

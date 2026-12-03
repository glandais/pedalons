import type { CompassPoint, GeoPoint, Practice, WindDirection } from '@/api/dto'

/**
 * What the ride form tells the route picker about the ride it is choosing for, so the picker can
 * preset its filters and show « Départ à … » and the start/finish gap (docs/LEDGER_*.md WEB-232,
 * plan `2026-11-29-sortie-choix-du-parcours.md` §9).
 */
export interface RoutePickerContext {
  /** The ride's start place: proximity, « Départ à … », gap. */
  start?: GeoPoint
  /** The ride's finish place; absent with a start means a loop. */
  end?: GeoPoint
  /** The wind sector at departure, preset as is (plan §9: no inversion). */
  wind?: WindDirection
  /** The target group's practice. */
  practice?: Practice
  /** The group the route is chosen for: its name heads the picker. */
  subject?: { name: string }
  /** Team organisation or administration, or platform admin: the « last used » sort is theirs. */
  canSortByLastUsed: boolean
}

const WIND_DIRECTIONS = {
  N: 'NORTH',
  NE: 'NORTH_EAST',
  E: 'EAST',
  SE: 'SOUTH_EAST',
  S: 'SOUTH',
  SW: 'SOUTH_WEST',
  W: 'WEST',
  NW: 'NORTH_WEST',
} as const satisfies Record<CompassPoint, WindDirection>

/** The weather's eight-point compass reading as the routes filter's `WindDirection`. */
export function compassToWindDirection(compass: CompassPoint): WindDirection {
  return WIND_DIRECTIONS[compass]
}

const COMPASS_OF_WIND = Object.fromEntries(
  Object.entries(WIND_DIRECTIONS).map(([compass, wind]) => [wind, compass])
) as Record<WindDirection, CompassPoint>

/** The routes filter's `WindDirection` as the generator's `CompassPoint`: the inverse of `compassToWindDirection`. */
export function windDirectionToCompass(wind: WindDirection): CompassPoint {
  return COMPASS_OF_WIND[wind]
}

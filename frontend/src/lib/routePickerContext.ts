import type { CompassPoint, WindDirection } from '@/api/dto'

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

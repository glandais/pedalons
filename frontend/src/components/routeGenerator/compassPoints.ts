import { CompassPoint } from '@/api/dto'
import { tRegister, type TranslationKey } from '@/lib/i18nUtils'

/** The abbreviation shown on a button, and the full name that labels it for a screen reader. */
export const COMPASS: Record<CompassPoint, { short: TranslationKey; full: TranslationKey }> = {
  N: { short: tRegister('rides.weather.compass.N'), full: tRegister('routeGenerator.bearing.N') },
  NE: {
    short: tRegister('rides.weather.compass.NE'),
    full: tRegister('routeGenerator.bearing.NE'),
  },
  E: { short: tRegister('rides.weather.compass.E'), full: tRegister('routeGenerator.bearing.E') },
  SE: {
    short: tRegister('rides.weather.compass.SE'),
    full: tRegister('routeGenerator.bearing.SE'),
  },
  S: { short: tRegister('rides.weather.compass.S'), full: tRegister('routeGenerator.bearing.S') },
  SW: {
    short: tRegister('rides.weather.compass.SW'),
    full: tRegister('routeGenerator.bearing.SW'),
  },
  W: { short: tRegister('rides.weather.compass.W'), full: tRegister('routeGenerator.bearing.W') },
  NW: {
    short: tRegister('rides.weather.compass.NW'),
    full: tRegister('routeGenerator.bearing.NW'),
  },
}

/** Row by row, the centre standing for « Peu importe ». */
export const COMPASS_GRID: (CompassPoint | null)[] = [
  CompassPoint.NW,
  CompassPoint.N,
  CompassPoint.NE,
  CompassPoint.W,
  null,
  CompassPoint.E,
  CompassPoint.SW,
  CompassPoint.S,
  CompassPoint.SE,
]

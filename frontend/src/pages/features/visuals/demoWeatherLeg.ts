import {
  CompassPoint,
  WeatherCheckpointKind,
  WeatherCondition,
  WeatherStatus,
  type DepartureWeatherDto,
  type RideWeatherSummaryDto,
  type TrackDto,
  type WeatherAttributionDto,
  type WeatherLegDto,
} from '@/api/dto'
import { distance } from '@/components/map/gradientColors'
import { DEMO_CHECKPOINTS, DEMO_WEATHER } from './demoMapData'
import type { LngLat } from './demoMapTypes'

/** The provider of this forecast (backend application.properties), credited on the map as on a ride's. */
export const DEMO_WEATHER_ATTRIBUTION: WeatherAttributionDto = {
  name: 'Open-Meteo.com',
  url: 'https://open-meteo.com/',
}

const COMPASS = [
  CompassPoint.N,
  CompassPoint.NE,
  CompassPoint.E,
  CompassPoint.SE,
  CompassPoint.S,
  CompassPoint.SW,
  CompassPoint.W,
  CompassPoint.NW,
]

/** The eight-point rose of a direction in degrees. */
export function compassOf(direction: number): CompassPoint {
  return COMPASS[Math.round((((direction % 360) + 360) % 360) / 45) % 8]
}

// A code table, not a colour table: the DTO requires a weatherCode and nothing displays it. The first
// WMO code of each condition's row in WeatherConditionsDto's folding table.
const WMO: Record<WeatherCondition, number> = {
  CLEAR: 0,
  MOSTLY_CLEAR: 1,
  PARTLY_CLOUDY: 2,
  OVERCAST: 3,
  FOG: 45,
  DRIZZLE: 51,
  FREEZING_RAIN: 56,
  RAIN: 61,
  HEAVY_RAIN: 65,
  SHOWERS: 80,
  SNOW: 71,
  THUNDERSTORM: 95,
}

const START = DEMO_CHECKPOINTS[0]

/** What a group card's weather line reads: the departure hour at the start, the extremes over the leg. */
export const DEMO_WEATHER_SUMMARY: RideWeatherSummaryDto = {
  status: WeatherStatus.OK,
  condition: START.condition,
  daylight: START.daylight,
  temperature: START.temperature,
  temperatureMin: DEMO_WEATHER.summary.temperatureMin,
  temperatureMax: DEMO_WEATHER.summary.temperatureMax,
  maxPrecipitationProbability: DEMO_WEATHER.summary.maxPrecipitationProbability,
  wind: {
    speed: START.windSpeed,
    gusts: START.windGusts,
    direction: START.windDirection,
    compass: compassOf(START.windDirection),
  },
}

export const DEMO_LEG: WeatherLegDto = {
  status: WeatherStatus.OK,
  startTime: DEMO_WEATHER.startTime,
  arrivalTime: DEMO_WEATHER.arrivalTime,
  averageSpeed: DEMO_WEATHER.averageSpeedKmh,
  speedIsDefault: false,
  distance: DEMO_WEATHER.distanceM,
  checkpoints: DEMO_CHECKPOINTS.map((c, index) => ({
    index,
    kind: WeatherCheckpointKind[c.kind],
    distance: c.distanceM,
    elevation: c.elevationM,
    time: c.time,
    relativeWind: c.relativeWind,
    // relativeWindAngle and headwind are absent from the demo data: the visual draws the arrow of the
    // relative wind as a whole (RELATIVE_WIND_ANGLE), as the phase row does.
    weather: {
      time: c.time,
      weatherCode: WMO[c.condition],
      condition: c.condition,
      daylight: c.daylight,
      temperature: c.temperature,
      apparentTemperature: c.apparentTemperature,
      precipitationProbability: c.precipitationProbability,
      precipitation: 0,
      wind: {
        speed: c.windSpeed,
        gusts: c.windGusts,
        direction: c.windDirection,
        compass: compassOf(c.windDirection),
      },
    },
  })),
  segments: DEMO_WEATHER.segments.map((s) => ({
    fromDistance: s.fromM,
    toDistance: s.toM,
    relativeWind: s.relativeWind,
    headwind: 0,
  })),
  windExposure: DEMO_WEATHER.windExposureM,
  // No prevailingWind (not in the data); no rainAlert: the highest chance is 5 %, under the 50 % threshold.
  summary: DEMO_WEATHER_SUMMARY,
}

/** No sunrise in the data: the daylight tile then says « coucher » only. */
export const DEMO_DEPARTURE: DepartureWeatherDto = {
  status: WeatherStatus.OK,
  conditions: DEMO_LEG.checkpoints[0].weather,
  sunset: DEMO_WEATHER.sunset,
}

/**
 * The route as vertices with their distance, the segments joined without repeating their shared end
 * vertex. Within a segment, each vertex's distance is its haversine share of the segment's simplified
 * length, laid on [fromM, toM]: a checkpoint (on a boundary) then falls exactly on its vertex.
 */
function joined(): { line: LngLat[]; distances: number[] } {
  const line: LngLat[] = []
  const distances: number[] = []
  for (const segment of DEMO_WEATHER.segments) {
    const points = segment.coordinates
    const cumulative = [0]
    for (let i = 1; i < points.length; i++) {
      cumulative.push(
        cumulative[i - 1] + distance(points[i - 1][0], points[i - 1][1], points[i][0], points[i][1])
      )
    }
    const total = cumulative[cumulative.length - 1] || 1
    const span = segment.toM - segment.fromM
    points.forEach((point, i) => {
      const d = segment.fromM + (cumulative[i] / total) * span
      if (line.length > 0 && i === 0) {
        const last = line[line.length - 1]
        if (last[0] === point[0] && last[1] === point[1]) return
      }
      line.push(point)
      distances.push(d)
    })
  }
  return { line, distances }
}

const JOINED = joined()

/**
 * The route as one track whose 4th coordinate is the distance, for WeatherCheckpointMarkers, which
 * places points by distance on it (lib/weatherOnRoute.ts chainedDistances reads point[3]).
 */
export const DEMO_WEATHER_TRACKS: Pick<TrackDto, 'line'>[] = [
  {
    line: {
      type: 'LineString',
      coordinates: JOINED.line.map((p, i) => [p[0], p[1], 0, JOINED.distances[i]]),
    },
  },
]

/** The route's 2D line, joined the same way, for the direction chevrons. */
export const DEMO_WEATHER_LINE: LngLat[] = JOINED.line

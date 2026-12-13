import { readFileSync } from 'node:fs'
import type {
  CompassPoint,
  RelativeWind,
  RideDto,
  RideWeatherDto,
  RideWeatherSummaryDto,
  WeatherCheckpointDto,
  WeatherCondition,
  WeatherConditionsDto,
  WeatherLegDto,
  WindDto,
  WindSegmentDto,
} from '../../src/api/dto'

/**
 * A forecast for the demo clubs' Saturday ride (« Météo d'une sortie »): the ride is a year ahead,
 * out of the forecast's seven days, and the stack fetches none. A fine June morning, written once
 * so that every run draws the same weather: a southerly breeze rising, clear then a few clouds.
 * Its groups as `mobile/screenshots/seed.py` makes them: the first at the ride's time, the others
 * a quarter of an hour later, at 31, 27 and 23 km/h, all on the Forclaz loop. Node reads this file
 * as it is (answers.ts): type-only syntax.
 */

const DEPARTURE = Date.parse('2027-06-12T06:30:00Z') // 08:30 in Annecy
const SPEEDS = [31, 27, 23]
const STARTS = [0, 15, 15]
const DISTANCE = 55_400
const WIND_FROM = 190
const SUNRISE = '2027-06-12T03:53:00Z'
const SUNSET = '2027-06-12T19:27:00Z'

const iso = (ms: number) => new Date(ms).toISOString().replace('.000Z', 'Z')
const hours = (ms: number) => (ms - DEPARTURE) / 3_600_000

function compass(degrees: number): CompassPoint {
  const points: CompassPoint[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  return points[Math.round((((degrees % 360) + 360) % 360) / 45) % 8]
}

function wind(at: number): WindDto {
  const h = Math.max(0, hours(at))
  const direction = Math.round(WIND_FROM - 10 + 6 * h)
  return {
    speed: Math.round(14 + 2.5 * h),
    gusts: Math.round(20 + 4 * h),
    direction,
    compass: compass(direction),
  }
}

function conditions(at: number): WeatherConditionsDto {
  const h = Math.max(0, hours(at))
  const condition: WeatherCondition = h < 1 ? 'CLEAR' : h < 2 ? 'MOSTLY_CLEAR' : 'PARTLY_CLOUDY'
  const temperature = Math.round(14 + 2.4 * h)
  return {
    time: iso(Math.round(at / 3_600_000) * 3_600_000),
    weatherCode: { CLEAR: 0, MOSTLY_CLEAR: 1, PARTLY_CLOUDY: 2 }[condition as string] ?? 2,
    condition,
    daylight: true,
    temperature,
    apparentTemperature: temperature - 1,
    precipitationProbability: Math.round(5 + 4 * h),
    precipitation: 0,
    wind: wind(at),
  }
}

/** The loop's points, `[lng, lat]`, and the distance along it at each, scaled to the route's. */
function track(): { points: number[][]; along: number[] } {
  const file = new URL('../../../.e2e/demo-tracks.json', import.meta.url)
  const points = (
    JSON.parse(readFileSync(file, 'utf8')) as Record<string, { lng: number; lat: number }[]>
  ).forclaz.map(({ lng, lat }) => [lng, lat])
  const along = [0]
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const dx = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)
    along.push(along[i - 1] + Math.hypot(dx, b[1] - a[1]))
  }
  const scale = DISTANCE / along[along.length - 1]
  return { points, along: along.map((d) => d * scale) }
}

/** The mean head component of `w` between two distances, km/h: positive against the rider. */
function meanHeadwind(
  { points, along }: ReturnType<typeof track>,
  from: number,
  to: number,
  w: WindDto
) {
  let sum = 0
  let length = 0
  for (let i = 1; i < points.length; i++) {
    if (along[i] <= from || along[i - 1] >= to) continue
    const [a, b] = [points[i - 1], points[i]]
    const dx = (b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180)
    const road = (Math.atan2(dx, b[1] - a[1]) * 180) / Math.PI
    const step = along[i] - along[i - 1]
    sum += step * w.speed * Math.cos(((w.direction - road) * Math.PI) / 180)
    length += step
  }
  return { headwind: Math.round(sum / length) + 0 }
}

function leg(groupId: string, index: number, line: ReturnType<typeof track>): WeatherLegDto {
  const start = DEPARTURE + STARTS[index] * 60_000
  const speed = SPEEDS[index]
  const passage = (distance: number) => start + (distance / 1000 / speed) * 3_600_000
  const marks = [0, 15_000, 30_000, 45_000, DISTANCE]
  const checkpoints: WeatherCheckpointDto[] = []
  const segments: WindSegmentDto[] = []
  const exposure = { head: 0, cross: 0, tail: 0 }
  marks.forEach((distance, i) => {
    const time = passage(distance)
    const weather = conditions(time)
    const [from, to] = i < marks.length - 1 ? [distance, marks[i + 1]] : [marks[i - 1], distance]
    const { headwind } = meanHeadwind(line, from, to, weather.wind)
    const ratio = Math.max(-1, Math.min(1, headwind / weather.wind.speed))
    const relativeWind: RelativeWind =
      headwind > weather.wind.speed / 2
        ? 'HEAD'
        : headwind < -weather.wind.speed / 2
          ? 'TAIL'
          : 'CROSS'
    checkpoints.push({
      index: i,
      kind: i === 0 ? 'START' : i === marks.length - 1 ? 'FINISH' : 'EN_ROUTE',
      distance,
      time: iso(time),
      weather,
      relativeWind,
      headwind,
      relativeWindAngle: Math.round(180 - (Math.acos(ratio) * 180) / Math.PI),
    })
    if (i < marks.length - 1) {
      segments.push({ fromDistance: from, toDistance: to, relativeWind, headwind })
      exposure[relativeWind === 'HEAD' ? 'head' : relativeWind === 'TAIL' ? 'tail' : 'cross'] +=
        to - from
    }
  })
  const temperatures = checkpoints.map(({ weather }) => weather!.temperature)
  const first = checkpoints[0].weather!
  const summary: RideWeatherSummaryDto = {
    status: 'OK',
    weatherCode: first.weatherCode,
    condition: first.condition,
    daylight: true,
    temperature: first.temperature,
    temperatureMin: Math.min(...temperatures),
    temperatureMax: Math.max(...temperatures),
    maxPrecipitationProbability: Math.max(
      ...checkpoints.map(({ weather }) => weather!.precipitationProbability ?? 0)
    ),
    wind: first.wind,
  }
  return {
    groupId,
    status: 'OK',
    startTime: iso(start),
    averageSpeed: speed,
    speedIsDefault: false,
    distance: DISTANCE,
    arrivalTime: iso(passage(DISTANCE)),
    fetchedAt: FETCHED,
    checkpoints,
    segments,
    windExposure: exposure,
    prevailingWind: {
      ...wind(passage(DISTANCE / 2)),
      gusts: Math.max(...checkpoints.map(({ weather }) => weather!.wind.gusts ?? 0)),
    },
    summary,
    departure: departure(start),
  }
}

const FETCHED = '2027-06-12T05:00:00Z'

function departure(at: number) {
  return {
    status: 'OK' as const,
    conditions: conditions(at),
    sunrise: SUNRISE,
    sunset: SUNSET,
    fetchedAt: FETCHED,
  }
}

/** The forecast of the Saturday ride whose groups are `groups`, fastest first. */
export function rideWeather(groups: string[]): RideWeatherDto {
  const line = track()
  return {
    status: 'OK',
    fetchedAt: FETCHED,
    departure: departure(DEPARTURE),
    legs: groups.map((id, i) => leg(id, i, line)),
    attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
  }
}

/** The ride's own weather line, the one its card and its departure block read. */
export function withWeatherLine(ride: RideDto): RideDto {
  const legs = rideWeather(ride.groups.map(({ id }) => id)).legs
  const all = legs.flatMap(({ summary }) => [summary!.temperatureMin!, summary!.temperatureMax!])
  return {
    ...ride,
    weather: {
      ...legs[0].summary!,
      temperatureMin: Math.min(...all),
      temperatureMax: Math.max(...all),
    },
  }
}

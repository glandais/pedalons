import { RouteGeneratorType } from '@/api/dto'
import { DEMO_PROPOSALS } from './demoMapData'

export const DEMO_TIMEZONE = 'Europe/Paris'

/** The demo ride's day: Saturday 28 November (features.demo.ride.weekday and .month). */
export const DEMO_RIDE_DAY = 28

/** The request behind DEMO_PROPOSALS (see demoMapData.ts header): a 70 km road loop. */
export const DEMO_GENERATOR = { distanceKm: 70, type: RouteGeneratorType.ROAD } as const

/** Group A rides the first proposal (the one the generator selects), at its own pace. */
export const DEMO_GROUP_A = {
  route: DEMO_PROPOSALS[0],
  departure: '2026-11-30T07:00:00Z', // 08:00 in Paris
  averageSpeedKmh: 31,
} as const

/** The other groups' departures (WP2 replaces B's with DEMO_WEATHER.startTime). */
export const DEMO_GROUP_C_DEPARTURE = '2026-11-30T07:30:00Z'

/** Departure + distance / speed, rounded to the minute, as an ISO instant. */
export function arrivalOf(departure: string, distanceM: number, speedKmh: number): string {
  return new Date(
    Date.parse(departure) + Math.round((distanceM / 1000 / speedKmh) * 60) * 60_000
  ).toISOString()
}

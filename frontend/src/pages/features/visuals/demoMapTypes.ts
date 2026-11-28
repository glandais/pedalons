import type { RelativeWind, WeatherCondition } from '@/api/dto'

/** [lng, lat] */
export type LngLat = [number, number]

/** A generated route, simplified, with the figures its proposal card shows. */
export interface DemoRoute {
  coordinates: LngLat[]
  /** [[minLng, minLat], [maxLng, maxLat]] */
  bounds: [LngLat, LngLat]
  distanceM: number
  ascentM: number
  teamShare: number
  unpavedShare: number
}

/** A stretch of the weather route with one relative wind, as the API's leg segments cut it. */
export interface DemoWindSegment {
  relativeWind: RelativeWind
  fromM: number
  toM: number
  coordinates: LngLat[]
}

export interface DemoWeatherRoute {
  bounds: [LngLat, LngLat]
  distanceM: number
  ascentM: number
  startTime: string
  arrivalTime: string
  averageSpeedKmh: number
  sunset: string
  windExposureM: { head: number; cross: number; tail: number }
  summary: { temperatureMin: number; temperatureMax: number; maxPrecipitationProbability: number }
  segments: DemoWindSegment[]
}

/** A weather checkpoint of the leg: where, when, and the forecast there (wind speed as the API gives it). */
export interface DemoCheckpoint {
  kind: 'START' | 'EN_ROUTE' | 'FINISH'
  distanceM: number
  elevationM: number
  position: LngLat
  time: string
  condition: WeatherCondition
  daylight: boolean
  temperature: number
  apparentTemperature: number
  precipitationProbability: number
  windSpeed: number
  windGusts: number
  windDirection: number
  relativeWind: RelativeWind
}

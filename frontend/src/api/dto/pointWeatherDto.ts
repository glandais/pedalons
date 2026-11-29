import type { DepartureWeatherDto } from './departureWeatherDto.ts'
import type { Instant } from './instant.ts'
import type { WeatherAttributionDto } from './weatherAttributionDto.ts'

/**
 * The weather at one point and one instant, read from the server's cache
 */
export interface PointWeatherDto {
  /** For NOT_YET_AVAILABLE: when the forecast opens, seven days before the instant */
  availableFrom?: Instant
  /** The forecast at the point at the instant. OK and STALE carry conditions; UNAVAILABLE: the server has asked for it, read again a few seconds later; NOT_YET_AVAILABLE beyond seven days; OUT_OF_RANGE for an instant already past. */
  departure: DepartureWeatherDto
  /** The credit the forecast's licence asks for */
  attribution: WeatherAttributionDto
}

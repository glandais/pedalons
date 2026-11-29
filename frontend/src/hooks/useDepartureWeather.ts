import { useEffect, useMemo, useState } from 'react'
import { useDebouncedValue } from '@mantine/hooks'
import {
  ErrorCode,
  WeatherStatus,
  type GeoPoint,
  type GetDepartureWeatherParams,
  type PointWeatherDto,
  type WindDirection,
} from '@/api/dto'
import { useGetDepartureWeather } from '@/api/endpoints/weather/weather'
import { ApiClientError, apiErrorCode } from '@/lib/apiError'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { compassToWindDirection } from '@/lib/routePickerContext'

/** Wait this long after the last change of the point or the date before asking. */
export const DEPARTURE_WEATHER_DEBOUNCE_MS = 800
/** The server answers UNAVAILABLE while it fetches the forecast: read again after each delay. */
export const UNAVAILABLE_REREAD_DELAYS_MS = [3_000, 8_000, 20_000] as const
/** Wait when a 429 carries no `Retry-After`. */
export const RATE_LIMIT_FALLBACK_SECONDS = 60

export type DepartureWeatherState =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'pending' }
  | { kind: 'unavailable'; retry: () => void }
  | { kind: 'rateLimited' }
  | { kind: 'error'; retry: () => void }
  | { kind: 'ready'; weather: PointWeatherDto }

/** The request for a point and an instant: 5 decimals (~1 m), ISO to the second, in Z. */
export function departureWeatherParams(point: GeoPoint, at: Date): GetDepartureWeatherParams {
  const round = (n: number) => Math.round(n * 1e5) / 1e5
  return {
    lat: round(point.lat),
    lon: round(point.lng),
    at: at.toISOString().replace(/\.\d{3}Z$/, 'Z'),
  }
}

/** The wind sector at departure once a forecast is there, to preset the route picker with. */
export function departureWind(state: DepartureWeatherState): WindDirection | undefined {
  if (state.kind !== 'ready') return undefined
  const { status, conditions } = state.weather.departure
  if (status !== WeatherStatus.OK && status !== WeatherStatus.STALE) return undefined
  return conditions ? compassToWindDirection(conditions.wind.compass) : undefined
}

const PLACEHOLDER: GetDepartureWeatherParams = { lat: 0, lon: 0, at: '' }

/**
 * The forecast at the ride form's departure point and date (docs/LEDGER_*.md WEB-232, plan §4.3).
 * Client-side only and rate-limited per account: asks nothing without a point and a valid date,
 * waits for the inputs to settle, reads again at spaced delays while the server answers
 * UNAVAILABLE and then stops (`retry` starts over), waits `Retry-After` on a 429.
 */
export function useDepartureWeather(
  teamSlug: string,
  point: GeoPoint | undefined,
  at: Date | undefined
): DepartureWeatherState {
  const valid = !!point && !!at && !Number.isNaN(at.getTime())
  const rawKey = valid ? JSON.stringify(departureWeatherParams(point, at)) : ''
  const [key] = useDebouncedValue(rawKey, DEPARTURE_WEATHER_DEBOUNCE_MS)
  const params = useMemo(
    () => (key ? (JSON.parse(key) as GetDepartureWeatherParams) : undefined),
    [key]
  )
  const enabled = valid && !!params

  const [attemptState, setAttemptState] = useState({ key, count: 0 })
  const attempts = attemptState.key === key ? attemptState.count : 0

  const query = useGetDepartureWeather(teamSlug, params ?? PLACEHOLDER, {
    query: {
      enabled,
      retry: false,
      refetchOnWindowFocus: false,
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    request: { skipErrorToast: true },
  })
  const { data, error, dataUpdatedAt, errorUpdatedAt, isFetching, refetch } = query

  const unavailableData = data?.departure.status === WeatherStatus.UNAVAILABLE
  const rateLimited =
    !!error && apiErrorCode(error) === ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED && !isFetching

  useEffect(() => {
    if (!enabled || isFetching || !unavailableData || error) return
    if (attempts >= UNAVAILABLE_REREAD_DELAYS_MS.length) return
    const timer = setTimeout(() => {
      setAttemptState({ key, count: attempts + 1 })
      void refetch()
    }, UNAVAILABLE_REREAD_DELAYS_MS[attempts])
    return () => clearTimeout(timer)
  }, [enabled, isFetching, unavailableData, error, attempts, key, refetch, dataUpdatedAt])

  useEffect(() => {
    if (!enabled || !rateLimited) return
    const seconds =
      (error instanceof ApiClientError ? error.retryAfterSeconds : undefined) ??
      RATE_LIMIT_FALLBACK_SECONDS
    const timer = setTimeout(() => void refetch(), seconds * 1000)
    return () => clearTimeout(timer)
  }, [enabled, rateLimited, error, errorUpdatedAt, refetch])

  if (!enabled) return { kind: 'idle' }
  if (rawKey !== key) return { kind: 'loading' }
  if (rateLimited) return { kind: 'rateLimited' }
  if (error && !isFetching) {
    return {
      kind: 'error',
      retry: () => {
        void refetch()
      },
    }
  }
  if (!data) return { kind: 'loading' }
  if (unavailableData) {
    if (isFetching || attempts < UNAVAILABLE_REREAD_DELAYS_MS.length) return { kind: 'pending' }
    return {
      kind: 'unavailable',
      retry: () => {
        setAttemptState({ key, count: 0 })
        void refetch()
      },
    }
  }
  return { kind: 'ready', weather: data }
}

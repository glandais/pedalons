import { useCallback, useRef } from 'react'
import { WeatherStatus } from '@/api/dto'

/** How often the server is asked whether a ride's or trip's forecast has landed. */
export const WEATHER_POLL_MS = 15_000
/** How long a page view waits for it, counted from the first UNAVAILABLE read. */
export const WEATHER_GIVE_UP_MS = 3 * 60_000

type Part = { status?: string } | undefined
type WeatherPayload = {
  status?: string
  departure?: Part
  legs?: (Part & { departure?: Part })[]
  stages?: { leg?: Part; departure?: Part }[]
}

/**
 * Whether a ride's or trip's weather is still on its way: its overall status is UNAVAILABLE (nothing
 * in the server's cache yet), or any of its legs (a ride's groups, a trip's stages) or departure
 * blocks (the meeting point, each leg's, each stage's) is, while the whole is neither out of range nor beyond the horizon. OK, STALE, NOT_YET_AVAILABLE, NO_LOCATION
 * and OUT_OF_RANGE are answers, not waits.
 */
export function weatherPending(data: WeatherPayload | undefined): boolean {
  if (!data) return false
  if (data.status === WeatherStatus.UNAVAILABLE) return true
  if (data.status === WeatherStatus.OUT_OF_RANGE || data.status === WeatherStatus.NOT_YET_AVAILABLE)
    return false
  const parts: Part[] = [
    data.departure,
    ...(data.legs ?? []).flatMap((l) => [l, l?.departure]),
    ...(data.stages ?? []).flatMap((s) => [s.leg, s.departure]),
  ]
  return parts.some((p) => p?.status === WeatherStatus.UNAVAILABLE)
}

/**
 * `refetchInterval` for a ride's or trip's weather query (ledger `WEB-243`): the forecast of a
 * freshly published ride arrives within seconds (`API-240`) or a few minutes, yet the page reads it
 * once. While {@link weatherPending}, ask again every 15 s, for 3 minutes from the first pending
 * read of this query, then leave the retry action to the person. Background tabs are not polled
 * (React Query's `refetchIntervalInBackground` stays off). Same shape as
 * `useElevationRefetchInterval`; one query option shared by every screen reading the same key.
 */
export function useWeatherRefetchInterval() {
  // One window per query: a page that stays mounted while its key changes restarts it
  const started = useRef<{ hash: string; at: number } | null>(null)
  return useCallback((query: { queryHash: string; state: { data: unknown } }): number | false => {
    if (!weatherPending(query.state.data as WeatherPayload | undefined)) {
      started.current = null
      return false
    }
    if (started.current?.hash !== query.queryHash) {
      started.current = { hash: query.queryHash, at: Date.now() }
    }
    return Date.now() - started.current.at < WEATHER_GIVE_UP_MS ? WEATHER_POLL_MS : false
  }, [])
}

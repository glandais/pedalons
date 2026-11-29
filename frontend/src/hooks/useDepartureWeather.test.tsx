import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorCode, WeatherStatus, type PointWeatherDto } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import { conditions } from '@/test/weatherFixtures'

const mutator = vi.hoisted(() => vi.fn())
vi.mock('@/lib/axiosInstance', () => ({ axiosMutator: mutator }))

import {
  DEPARTURE_WEATHER_DEBOUNCE_MS,
  RATE_LIMIT_FALLBACK_SECONDS,
  UNAVAILABLE_REREAD_DELAYS_MS,
  departureWeatherParams,
  departureWind,
  useDepartureWeather,
  type DepartureWeatherState,
} from './useDepartureWeather'

const attribution = { name: 'Open-Meteo', url: 'https://open-meteo.com' }
const answer = (status: WeatherStatus, withConditions = false): PointWeatherDto => ({
  departure: { status, conditions: withConditions ? conditions : undefined },
  attribution,
})

const POINT = { lat: 45.1, lng: 5.7 }
const AT = new Date('2026-12-01T08:00:00.000Z')

function render(props: { point?: typeof POINT; at?: Date } = { point: POINT, at: AT }) {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(
    (props: { point?: typeof POINT; at?: Date }) =>
      useDepartureWeather('team', props.point, props.at),
    { wrapper, initialProps: props }
  )
}

const flush = (ms = 0) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
  vi.useFakeTimers()
  mutator.mockReset()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('departureWeatherParams', () => {
  it('rounds to 5 decimals and drops the milliseconds', () => {
    expect(departureWeatherParams({ lat: 45.123456789, lng: 5.987654321 }, AT)).toEqual({
      lat: 45.12346,
      lon: 5.98765,
      at: '2026-12-01T08:00:00Z',
    })
  })
})

describe('departureWind', () => {
  it('reads the sector of an OK forecast only', () => {
    const ok: DepartureWeatherState = { kind: 'ready', weather: answer(WeatherStatus.OK, true) }
    expect(departureWind(ok)).toBe('SOUTH_WEST')
    const unavailable: DepartureWeatherState = {
      kind: 'ready',
      weather: answer(WeatherStatus.UNAVAILABLE),
    }
    expect(departureWind(unavailable)).toBeUndefined()
    expect(departureWind({ kind: 'idle' })).toBeUndefined()
  })
})

describe('useDepartureWeather', () => {
  it('asks nothing without a point or a date', async () => {
    const a = render({ at: AT })
    const b = render({ point: POINT })
    const c = render({ point: POINT, at: new Date('nope') })
    await flush(DEPARTURE_WEATHER_DEBOUNCE_MS * 2)
    expect(mutator).not.toHaveBeenCalled()
    for (const r of [a, b, c]) expect(r.result.current.kind).toBe('idle')
  })

  it('reads the forecast and never reads an OK, NOT_YET or OUT_OF_RANGE answer again', async () => {
    for (const status of [
      WeatherStatus.OK,
      WeatherStatus.NOT_YET_AVAILABLE,
      WeatherStatus.OUT_OF_RANGE,
    ]) {
      mutator.mockReset()
      mutator.mockResolvedValue(answer(status, status === WeatherStatus.OK))
      const { result, unmount } = render()
      expect(result.current.kind).toBe('loading')
      await flush(0)
      expect(result.current.kind).toBe('ready')
      await flush(60_000)
      expect(mutator).toHaveBeenCalledTimes(1)
      unmount()
    }
  })

  it('debounces two quick changes into one request', async () => {
    mutator.mockResolvedValue(answer(WeatherStatus.OK, true))
    const { rerender } = render()
    await flush(0)
    mutator.mockClear()
    rerender({ point: POINT, at: new Date('2026-12-02T08:00:00Z') })
    await flush(300)
    rerender({ point: POINT, at: new Date('2026-12-03T08:00:00Z') })
    await flush(DEPARTURE_WEATHER_DEBOUNCE_MS - 1)
    expect(mutator).not.toHaveBeenCalled()
    await flush(1)
    expect(mutator).toHaveBeenCalledTimes(1)
    expect(mutator.mock.calls[0][0].params.at).toBe('2026-12-03T08:00:00Z')
  })

  it('reads UNAVAILABLE again at spaced delays, then gives up until retry', async () => {
    mutator.mockResolvedValue(answer(WeatherStatus.UNAVAILABLE))
    const { result } = render()
    await flush(0)
    expect(result.current.kind).toBe('pending')
    let reads = 1
    for (const delay of UNAVAILABLE_REREAD_DELAYS_MS) {
      await flush(delay - 1)
      expect(mutator).toHaveBeenCalledTimes(reads)
      await flush(1)
      reads += 1
      expect(mutator).toHaveBeenCalledTimes(reads)
    }
    expect(result.current.kind).toBe('unavailable')
    await flush(120_000)
    expect(mutator).toHaveBeenCalledTimes(reads)

    mutator.mockResolvedValue(answer(WeatherStatus.OK, true))
    const state = result.current
    if (state.kind !== 'unavailable') throw new Error('expected unavailable')
    await act(async () => state.retry())
    await flush(0)
    expect(result.current.kind).toBe('ready')
  })

  it('waits Retry-After after a 429 then reads again, without a button', async () => {
    mutator.mockRejectedValueOnce(
      new ApiClientError(429, { code: ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED } as never, 5)
    )
    mutator.mockResolvedValue(answer(WeatherStatus.OK, true))
    const { result } = render()
    await flush(0)
    expect(result.current.kind).toBe('rateLimited')
    await flush(4_999)
    expect(mutator).toHaveBeenCalledTimes(1)
    await flush(1)
    await flush(0)
    expect(mutator).toHaveBeenCalledTimes(2)
    await flush(10)
    expect(result.current.kind).toBe('ready')
  })

  it('falls back on a minute without Retry-After', async () => {
    mutator.mockRejectedValueOnce(
      new ApiClientError(429, { code: ErrorCode.DEPARTURE_WEATHER_RATE_LIMITED } as never)
    )
    mutator.mockResolvedValue(answer(WeatherStatus.OK, true))
    render()
    await flush(0)
    await flush(RATE_LIMIT_FALLBACK_SECONDS * 1000 - 1)
    expect(mutator).toHaveBeenCalledTimes(1)
    await flush(1)
    expect(mutator).toHaveBeenCalledTimes(2)
  })

  it('turns another failure into an error with a retry', async () => {
    mutator.mockRejectedValueOnce(new Error('boom'))
    mutator.mockResolvedValue(answer(WeatherStatus.OK, true))
    const { result } = render()
    await flush(0)
    const state = result.current
    if (state.kind !== 'error') throw new Error('expected error')
    await act(async () => state.retry())
    await flush(0)
    expect(result.current.kind).toBe('ready')
  })
})

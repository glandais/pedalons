import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { WeatherStatus } from '@/api/dto'
import { useWeatherRefetchInterval, weatherPending } from './useWeatherRefetchInterval'

const S = WeatherStatus
const query = (data: unknown, queryHash = 'q1') => ({ queryHash, state: { data } })
const ride = (status: string, ...legs: string[]) => ({
  status,
  legs: legs.map((s) => ({ status: s })),
})
const trip = (status: string, ...stages: string[]) => ({
  status,
  stages: stages.map((s) => ({ leg: { status: s } })),
})

afterEach(() => vi.useRealTimers())

describe('weatherPending', () => {
  it('waits on an UNAVAILABLE whole, or a leg or stage that is while the whole is in range', () => {
    expect(weatherPending(ride(S.UNAVAILABLE))).toBe(true)
    expect(weatherPending(ride(S.OK, S.OK, S.UNAVAILABLE))).toBe(true)
    expect(weatherPending(trip(S.OK, S.OK, S.UNAVAILABLE))).toBe(true)
    expect(weatherPending(trip(S.UNAVAILABLE))).toBe(true)
  })

  it('waits on an UNAVAILABLE departure block, at the top or in a leg or stage', () => {
    const u = { status: S.UNAVAILABLE }
    expect(weatherPending({ status: S.STALE, departure: u, legs: [{ status: S.OK }] })).toBe(true)
    expect(weatherPending({ status: S.STALE, legs: [{ status: S.OK, departure: u }] })).toBe(true)
    expect(
      weatherPending({ status: S.STALE, stages: [{ leg: { status: S.OK }, departure: u }] })
    ).toBe(true)
    expect(weatherPending({ status: S.OUT_OF_RANGE, departure: u })).toBe(false)
  })

  it('does not wait on any other status, nor on no data', () => {
    for (const s of [S.OK, S.STALE, S.NOT_YET_AVAILABLE, S.NO_LOCATION, S.OUT_OF_RANGE]) {
      expect(weatherPending(ride(s, S.OK))).toBe(false)
    }
    expect(weatherPending(ride(S.OUT_OF_RANGE, S.UNAVAILABLE))).toBe(false)
    expect(weatherPending(ride(S.NOT_YET_AVAILABLE, S.UNAVAILABLE))).toBe(false)
    expect(weatherPending(undefined)).toBe(false)
  })
})

describe('useWeatherRefetchInterval', () => {
  it('polls every 15 s while UNAVAILABLE, and stops as soon as the forecast arrives', () => {
    const { result } = renderHook(() => useWeatherRefetchInterval())
    expect(result.current(query(ride(S.UNAVAILABLE)))).toBe(15_000)
    expect(result.current(query(trip(S.OK, S.UNAVAILABLE)))).toBe(15_000)
    expect(result.current(query(ride(S.OK, S.OK)))).toBe(false)
  })

  it('does not poll on OUT_OF_RANGE, NOT_YET_AVAILABLE, OK, STALE or without data', () => {
    const { result } = renderHook(() => useWeatherRefetchInterval())
    for (const s of [S.OUT_OF_RANGE, S.NOT_YET_AVAILABLE, S.OK, S.STALE]) {
      expect(result.current(query(ride(s)))).toBe(false)
    }
    expect(result.current(query(undefined))).toBe(false)
  })

  it('gives up 3 minutes after the first UNAVAILABLE read, and restarts for another query', () => {
    vi.useFakeTimers()
    const { result } = renderHook(() => useWeatherRefetchInterval())
    expect(result.current(query(ride(S.UNAVAILABLE)))).toBe(15_000)
    vi.advanceTimersByTime(2 * 60_000)
    expect(result.current(query(ride(S.UNAVAILABLE)))).toBe(15_000)
    vi.advanceTimersByTime(61_000)
    expect(result.current(query(ride(S.UNAVAILABLE)))).toBe(false)
    expect(result.current(query(ride(S.UNAVAILABLE), 'q2'))).toBe(15_000)
  })
})

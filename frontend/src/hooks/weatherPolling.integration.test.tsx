import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { WeatherStatus } from '@/api/dto'

// Real QueryClient + fake timers: checks the data hooks really hand the interval to their query.
const net = vi.hoisted(() => ({ calls: [] as string[], status: 'UNAVAILABLE' }))
vi.mock('@/lib/axiosInstance', () => ({
  axiosMutator: (config: { url: string }) => {
    net.calls.push(config.url)
    if (config.url.endsWith('/weather')) return Promise.resolve({ status: net.status, legs: [] })
    return Promise.resolve({})
  },
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: { getState: () => ({ isAuthenticated: false }) },
  selectIsPlatformAdmin: () => false,
}))

import { useRideDetailData } from '@/pages/ride/rideDetailData'
import { useTripDetailData } from '@/pages/trip/tripDetailData'
import { useStageDetailData } from '@/pages/trip/stageDetailData'
import { useStageMapData } from '@/pages/trip/stageMapData'

const weatherCalls = () => net.calls.filter((u) => u.endsWith('/weather')).length

function setup(render: () => unknown) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(render, { wrapper })
}

const hooks: [string, () => unknown][] = [
  ['useRideDetailData', () => useRideDetailData('team', 'ride')],
  ['useTripDetailData', () => useTripDetailData('team', 'trip')],
  ['useStageDetailData', () => useStageDetailData('team', 'trip', 'stage')],
  ['useStageMapData', () => useStageMapData('team', 'trip', 'stage')],
]

describe.each(hooks)('%s weather polling', (_name, hook) => {
  beforeEach(() => {
    vi.useFakeTimers()
    net.calls = []
    net.status = WeatherStatus.UNAVAILABLE
  })
  afterEach(() => vi.useRealTimers())

  it('reads again every 15 s while UNAVAILABLE, and stops once it is OK', async () => {
    setup(hook)
    await vi.advanceTimersByTimeAsync(0)
    expect(weatherCalls()).toBe(1)
    await vi.advanceTimersByTimeAsync(15_000)
    expect(weatherCalls()).toBe(2)
    net.status = WeatherStatus.OK
    await vi.advanceTimersByTimeAsync(15_000)
    expect(weatherCalls()).toBe(3)
    await vi.advanceTimersByTimeAsync(60_000)
    expect(weatherCalls()).toBe(3)
  })

  it('gives up after 3 minutes of UNAVAILABLE', async () => {
    setup(hook)
    await vi.advanceTimersByTimeAsync(3 * 60_000 + 15_000)
    const n = weatherCalls()
    expect(n).toBeGreaterThanOrEqual(12)
    await vi.advanceTimersByTimeAsync(2 * 60_000)
    expect(weatherCalls()).toBe(n)
  })
})

import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { QueryClientProvider, dehydrate, hydrate, type QueryClient } from '@tanstack/react-query'
import { makeQueryClient } from '@/lib/queryClient'

type Request = { url: string; params?: { from?: string; to?: string } }
const api = vi.hoisted(() => ({ requests: [] as unknown[], answer: () => {} }))
vi.mock('@/lib/axiosInstance', () => ({
  axiosMutator: async (config: Request) => {
    api.requests.push(config)
    api.answer()
    return config.url === '/api/teams' ? { total: 1, teams: [] } : { total: 0 }
  },
}))
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/store/authStore', () => ({
  useAuthStore: { getState: () => ({ isAuthenticated: true }) },
}))

import { prefetchHomeFeed, useHomeFeedData, useMemberHomeData } from './homeFeedData'

const PARTICIPATIONS = '/api/users/me/participations'
const EVENTS = '/api/calendar/events'
const BEFORE = '2026-12-16T14:59:59.500Z'
const AFTER = '2026-12-16T15:00:00.200Z'

/** The hour each render took. Kept out of the markup: only the blocks may break the hydration. */
let hours: string[] = []

/** What the member home draws of its clock-bound blocks: their data, or a skeleton. */
function Probe() {
  const { nowIso, participations } = useHomeFeedData()
  const { week } = useMemberHomeData(nowIso)
  hours.push(nowIso)
  return (
    <>
      <p data-testid="next-ride">{participations.data ? 'data' : 'skeleton'}</p>
      <p data-testid="week">{week.data ? 'data' : 'skeleton'}</p>
    </>
  )
}

const home = (queryClient: QueryClient) => (
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Probe />
      </MemoryRouter>
    </QueryClientProvider>
  </StrictMode>
)

const prefetch = async () => {
  const queryClient = makeQueryClient({ isServer: true })
  await prefetchHomeFeed(queryClient, new URL('https://pedalons.test/'))
  return queryClient
}

const requestsTo = (url: string) => (api.requests as Request[]).filter((r) => r.url === url)

// docs/LEDGER_*.md WEB-341: the home asked for at 14:59:59 and hydrated at 15:00:00 looked for its
// prefetched answers under the next hour's keys, drew skeletons over the server's markup (React
// #418) and asked for everything again.
describe('the hour of the home, from the server to the browser (WEB-341)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(BEFORE))
    api.requests = []
    hours = []
    api.answer = () => {}
  })
  afterEach(() => {
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it.each([
    ['the render and the hydration', BEFORE],
    ['the prefetch and the render', AFTER],
  ])('hydrates cleanly when the hour turns between %s', async (_, renderedAt) => {
    const server = await prefetch()
    vi.setSystemTime(new Date(renderedAt))
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = renderToString(home(server))
    const serverText = container.textContent
    const state = JSON.parse(JSON.stringify(dehydrate(server)))

    vi.setSystemTime(new Date(AFTER))
    api.requests = []
    const client = makeQueryClient()
    hydrate(client, state)
    const onRecoverableError = vi.fn()
    const root = await act(async () => hydrateRoot(container, home(client), { onRecoverableError }))

    expect(onRecoverableError).not.toHaveBeenCalled()
    expect(new Set(hours)).toEqual(new Set(['2026-12-16T14:00:00.000Z']))
    expect(screen.getByTestId('next-ride')).toHaveTextContent('data')
    expect(screen.getByTestId('week')).toHaveTextContent('data')
    expect(container.textContent).toBe(serverText)
    // Nothing asked for again: the keys are the server's.
    expect(requestsTo(PARTICIPATIONS)).toEqual([])
    expect(requestsTo(EVENTS)).toEqual([])
    await act(async () => root.unmount())
  })

  it('prefetches the next ride and the week from the same hour, even when it turns meanwhile', async () => {
    api.answer = () => {
      if (requestsTo(PARTICIPATIONS).length > 0) vi.setSystemTime(new Date(AFTER))
    }
    await prefetch()

    const from = requestsTo(PARTICIPATIONS)[0].params?.from
    expect(from).toBe('2026-12-16T14:00:00.000Z')
    expect(requestsTo(EVENTS)[0].params).toEqual({ from, to: '2026-12-23T14:00:00.000Z' })
  })

  it('takes the current hour on an ordinary mount, an older answer still in the cache', async () => {
    const client = makeQueryClient()
    await prefetchHomeFeed(client, new URL('https://pedalons.test/'))
    vi.setSystemTime(new Date(AFTER))
    await act(async () => render(home(client)))

    expect(new Set(hours)).toEqual(new Set(['2026-12-16T15:00:00.000Z']))
  })
})

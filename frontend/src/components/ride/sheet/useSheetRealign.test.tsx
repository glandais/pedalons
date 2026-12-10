import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { QueryClientProvider } from '@tanstack/react-query'
import { makeQueryClient } from '@/lib/queryClient'
import type { ReactNode } from 'react'
import { ErrorCode } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

const state = vi.hoisted(() => ({
  offers: {} as Record<string, unknown>,
  retouch: (async () => undefined) as (slug: string, request: unknown) => Promise<unknown>,
}))

vi.mock('@/api/endpoints/route-generator/route-generator', () => ({
  getGetRouteRetouchOfferQueryOptions: (team: string, slug: string) => ({
    queryKey: ['offer', team, slug],
    queryFn: async () => state.offers[slug] ?? { available: false, operations: [] },
  }),
  retouchRoute: (_team: string, slug: string, request: unknown) => state.retouch(slug, request),
}))

import { useSheetRealign } from './useSheetRealign'

const move = { available: true, operations: ['MOVE_END'] }
const answer = (slug: string) => ({
  originalDistanceM: 61000,
  candidates: [{ distanceM: 63000, keptShare: 0.9, polyline: slug }],
})
const limited = () =>
  new ApiClientError(
    429,
    { code: ErrorCode.ROUTE_GENERATOR_RATE_LIMITED } as ConstructorParameters<
      typeof ApiClientError
    >[1],
    120
  )

type Params = Parameters<typeof useSheetRealign>[0]
const creation = {
  fromPolyline: vi.fn(async () => ({ slug: 'new', name: 'New' })),
  surfaceFor: (_t: unknown, fallback?: string) => fallback ?? 'ROAD',
}

function setup(initial: Partial<Params> = {}) {
  const client = makeQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return renderHook(
    (props: Partial<Params>) =>
      useSheetRealign({
        teamSlug: 'club',
        placeId: 'p2',
        slugsAway: ['a', 'b'],
        mark: () => 'm',
        spent: false,
        creation: creation as unknown as Params['creation'],
        surfaceOf: () => undefined,
        lineageOf: (slug) =>
          slug === 'v' ? { id: '9', slug: 'p', name: 'P', sharedM: 61_000 } : undefined,
        variantsOf: (slug) => (slug === 'v' ? ['w1', 'w2'] : []),
        ...props,
      }),
    { wrapper, initialProps: initial }
  )
}

beforeEach(() => {
  state.offers = { a: move, b: move }
  state.retouch = async (slug) => answer(slug)
  creation.fromPolyline.mockClear()
})
afterEach(cleanup)

describe('useSheetRealign (WEB-251)', () => {
  it('asks nothing at mounting, only offers the routes the engine can realign', async () => {
    const retouch = vi.fn(state.retouch)
    state.retouch = retouch
    state.offers = { a: move, b: { available: true, operations: ['RESIZE'] } }
    const { result } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    expect(result.current.stateOf('b').kind).toBe('unoffered')
    expect(result.current.eligible).toEqual(['a'])
    expect(retouch).not.toHaveBeenCalled()
  })

  it('shows nothing for an unavailable offer, and a sentence while the route is analysed', async () => {
    state.offers = {
      a: { available: false, unavailableReason: 'NOT_READY', operations: [] },
      b: { available: false, unavailableReason: 'ENGINE_UNAVAILABLE', operations: [] },
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('notReady'))
    expect(result.current.stateOf('b').kind).toBe('unoffered')
  })

  it('shows nothing when the quota is spent', async () => {
    const { result } = setup({ spent: true })
    expect(result.current.stateOf('a').kind).toBe('unoffered')
    expect(result.current.eligible).toEqual([])
  })

  it('sends one request per route, the second only after the answer of the first', async () => {
    const calls: string[] = []
    const resolvers: Record<string, (v: unknown) => void> = {}
    state.retouch = (slug) => {
      calls.push(slug)
      return new Promise((resolve) => {
        resolvers[slug] = resolve
      })
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.eligible).toEqual(['a', 'b']))
    act(() => result.current.ask(result.current.eligible))
    await waitFor(() => expect(calls).toEqual(['a']))
    expect(result.current.stateOf('a').kind).toBe('asking')
    expect(result.current.stateOf('b').kind).toBe('queued')
    await act(async () => resolvers.a(answer('a')))
    await waitFor(() => expect(calls).toEqual(['a', 'b']))
    await act(async () => resolvers.b(answer('b')))
    await waitFor(() => expect(result.current.stateOf('b').kind).toBe('proposal'))
    expect(result.current.stateOf('a').kind).toBe('proposal')
    expect(result.current.progress).toEqual({ done: 2, count: 2 })
  })

  it('keeps each finish place its own state, and asks nothing when the finish changes', async () => {
    const retouch = vi.fn(state.retouch)
    state.retouch = retouch
    const { result, rerender } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    act(() => result.current.ask(['a']))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('proposal'))
    act(() => result.current.keep('a'))
    expect(result.current.stateOf('a').kind).toBe('kept')
    rerender({ placeId: 'p3' })
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    expect(retouch).toHaveBeenCalledTimes(1)
    expect(retouch.mock.calls[0][1]).toMatchObject({ end: { placeId: 'p2' } })
    rerender({ placeId: 'p2' })
    expect(result.current.stateOf('a').kind).toBe('kept')
  })

  it('stops the queue at the rate limit, then asks the routes left on a retry', async () => {
    const calls: string[] = []
    state.retouch = async (slug) => {
      calls.push(slug)
      if (slug === 'a') throw limited()
      return answer(slug)
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.eligible).toEqual(['a', 'b']))
    act(() => result.current.ask(['a', 'b']))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('refused'))
    await waitFor(() => {
      const b = result.current.stateOf('b')
      expect(b).toMatchObject({ kind: 'refused', notAsked: true, retryAfterSeconds: 120 })
    })
    expect(calls).toEqual(['a'])
    act(() => result.current.retry('b'))
    await waitFor(() => expect(result.current.stateOf('b').kind).toBe('proposal'))
    expect(calls).toEqual(['a', 'b'])
  })

  it('asks the next seed on « more »', async () => {
    const seeds: number[] = []
    let fail = true
    state.retouch = async (slug, request) => {
      seeds.push((request as { seed: number }).seed)
      if (fail) {
        fail = false
        throw new ApiClientError(422, {
          code: ErrorCode.ROUTE_RETOUCH_NO_PROPOSAL,
        } as ConstructorParameters<typeof ApiClientError>[1])
      }
      return answer(slug)
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    act(() => result.current.ask(['a']))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('refused'))
    act(() => result.current.more('a'))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('proposal'))
    expect(seeds).toEqual([0, 1])
    act(() => result.current.keep('a'))
    expect(result.current.stateOf('a').kind).toBe('kept')
  })

  it('creates the proposal as a new route, keeps the parent of a variant and takes its variants over', async () => {
    const { result } = setup()
    const candidate = answer('a').candidates[0]
    const target = { indices: [0] }
    await act(async () => {
      await result.current.accept(
        target,
        'v',
        { polyline: 'x', type: 'ROAD', distanceM: 1, name: 'n' } as never,
        { candidate: candidate as never, answer: answer('a') as never }
      )
    })
    expect(creation.fromPolyline).toHaveBeenCalledWith(target, 'x', 'ROAD', {
      lineage: { parentSlug: 'p', sharedM: 0.9 * 61000 },
      takeOverVariants: { fromRouteSlug: 'v', keptM: 0.9 * 61000, variantSlugs: ['w1', 'w2'] },
    })
  })

  it('asks again on a retry after a refusal', async () => {
    let calls = 0
    state.retouch = async (slug) => {
      calls += 1
      if (calls === 1) {
        throw new ApiClientError(503, {
          code: ErrorCode.ROUTE_GENERATOR_BUSY,
        } as ConstructorParameters<typeof ApiClientError>[1])
      }
      return answer(slug)
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    act(() => result.current.ask(['a']))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('refused'))
    act(() => result.current.retry('a'))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('proposal'))
    expect(calls).toBe(2)
  })

  it('keeps a refusal and the rate limit when the finish changes and comes back, asking nothing', async () => {
    const calls: string[] = []
    state.retouch = async (slug, request) => {
      calls.push(`${slug}@${(request as { end: { placeId: string } }).end.placeId}`)
      if (slug === 'a') throw limited()
      return answer(slug)
    }
    const { result, rerender } = setup()
    await waitFor(() => expect(result.current.eligible).toEqual(['a', 'b']))
    act(() => result.current.ask(['a', 'b']))
    await waitFor(() => expect(result.current.stateOf('b').kind).toBe('refused'))
    rerender({ placeId: 'p3' })
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    // the application forgets failed requests nobody observes (lib/queryClient.ts)
    await new Promise((resolve) => setTimeout(resolve, 20))
    rerender({ placeId: 'p2' })
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('refused'))
    expect(result.current.stateOf('b')).toMatchObject({ kind: 'refused', notAsked: true })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls).toEqual(['a@p2'])
  })

  it('holds the queue while a request of a route that left the ride is in flight', async () => {
    const calls: string[] = []
    let release: (v: unknown) => void = () => {}
    state.retouch = (slug) => {
      calls.push(slug)
      return slug === 'a'
        ? new Promise((resolve) => (release = resolve))
        : Promise.resolve(answer(slug))
    }
    const { result, rerender } = setup()
    await waitFor(() => expect(result.current.eligible).toEqual(['a', 'b']))
    act(() => result.current.ask(['a', 'b']))
    await waitFor(() => expect(calls).toEqual(['a']))
    rerender({ slugsAway: ['b'] })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls).toEqual(['a'])
    await act(async () => release(answer('a')))
    await waitFor(() => expect(calls).toEqual(['a', 'b']))
  })

  it('keeps the request of a route in flight when its track mark is no longer known (WEB-272)', async () => {
    const calls: string[] = []
    let release: (v: unknown) => void = () => {}
    state.retouch = (slug) => {
      calls.push(slug)
      return new Promise((resolve) => (release = resolve))
    }
    const { result, rerender } = setup({ mark: () => '2026-01-01' })
    await waitFor(() => expect(result.current.eligible).toEqual(['a', 'b']))
    act(() => result.current.ask(['a']))
    await waitFor(() => expect(calls).toEqual(['a']))
    // the route left the groups: the lookup that gave the mark answers « undefined »
    rerender({ mark: () => 'undefined' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls).toEqual(['a'])
    expect(result.current.stateOf('a').kind).toBe('asking')
    await act(async () => release(answer('a')))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('proposal'))
    expect(calls).toEqual(['a'])
  })

  it('asks again once the wait of a rate-limit answer has passed (WEB-272)', async () => {
    const calls: string[] = []
    state.retouch = async (slug) => {
      calls.push(slug)
      if (calls.length === 1) throw limited()
      return answer(slug)
    }
    const { result } = setup()
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('offered'))
    act(() => result.current.ask(['a']))
    await waitFor(() => expect(result.current.stateOf('a').kind).toBe('refused'))
    // too early: the click changes nothing
    act(() => result.current.ask(['a']))
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(calls).toEqual(['a'])
    const now = Date.now()
    const spy = vi.spyOn(Date, 'now').mockReturnValue(now + 121_000)
    try {
      act(() => result.current.ask(['a']))
      await waitFor(() => expect(result.current.stateOf('a').kind).toBe('proposal'))
      expect(calls).toEqual(['a', 'a'])
    } finally {
      spy.mockRestore()
    }
  })
})

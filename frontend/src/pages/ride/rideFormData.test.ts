import { getGetTemplateQueryKey } from '@/api/endpoints/ride-templates/ride-templates'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { getListPublicationsQueryKey } from '@/api/endpoints/publications/publications'
import type {
  PublicationListResponse,
  RideDto,
  RideTemplateDto,
  RideTemplateListResponse,
} from '@/api/dto'
import {
  BASE_TEMPLATES_PARAMS,
  prefetchCreateRideForm,
  recentRidesParams,
  templateLastRideParams,
  rideStatusRequest,
  useRideBaseData,
  useTemplateLastRides,
  rideToRequest,
} from './rideFormData'

const calls = vi.hoisted(() => ({
  names: [] as Array<[string, ...unknown[]]>,
  ride: undefined as unknown,
  bulk: [] as string[][],
}))

const SEED = vi.hoisted(() => ({
  templates: {
    templates: [
      { id: 't1', slug: 'social', name: 'Social' },
      { id: 't2', slug: 'gravel', name: 'Gravel' },
    ],
    total: 2,
  },
  publications: { publications: [{ id: 'r1', slug: 'recente', type: 'RIDE' }], total: 1 },
}))

vi.mock('@/api/endpoints/ride-templates/ride-templates', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/api/endpoints/ride-templates/ride-templates')>()
  return {
    ...original,
    // Seeds what the real prefetch would, under the key it builds from the same params.
    prefetchListTemplatesQuery: async (qc: QueryClient, team: string, params: never) => {
      calls.names.push(['templates', team, params])
      qc.setQueryData(
        original.getListTemplatesQueryKey(team, params),
        SEED.templates as unknown as RideTemplateListResponse
      )
    },
    prefetchGetTemplateQuery: async (_qc: unknown, team: string, slug: string) => {
      calls.names.push(['template', team, slug])
    },
  }
})
vi.mock('@/api/endpoints/publications/publications', async (importOriginal) => {
  const original =
    await importOriginal<typeof import('@/api/endpoints/publications/publications')>()
  return {
    ...original,
    prefetchListPublicationsQuery: async (qc: QueryClient, team: string, params: never) => {
      calls.names.push(['publications', team, params])
      qc.setQueryData(
        original.getListPublicationsQueryKey(team, params),
        SEED.publications as unknown as PublicationListResponse
      )
    },
  }
})
// Every read by a hook stays pending: only what the cache was seeded with answers.
vi.mock('@/lib/axiosInstance', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  axiosMutator: () => new Promise(() => {}),
}))
vi.mock('@/api/endpoints/rides/rides', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/api/endpoints/rides/rides')>()
  return {
    ...original,
    prefetchGetRideQuery: async (qc: QueryClient, team: string, slug: string) => {
      calls.names.push(['ride', team, slug])
      qc.setQueryData(original.getGetRideQueryKey(team, slug), calls.ride as RideDto)
    },
  }
})
vi.mock('@/api/endpoints/places/places', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  prefetchListPlacesQuery: async () => {},
  prefetchGetPlaceQuery: async () => {},
}))
vi.mock('@/config/prefetchHelpers', () => ({
  prefetchTeamTags: async () => {},
  prefetchRoutesBulkChunked: async (_qc: unknown, _team: string, slugs: string[]) => {
    calls.bulk.push(slugs)
  },
}))

// docs/LEDGER_*.md API-60, plan §6: an edit form loads its dates as wall times of the ride's own zone,
// not of the browser's (Vitest runs in Europe/Paris). Read in Paris, the next save would move a
// Tokyo ride by seven hours.
const RIDE = {
  name: 'Boucle du mont Takao',
  media: { markdown: '', assets: { images: [], attachments: [] } },
  dateTime: '2026-10-10T23:00:00Z',
  publishAt: '2026-10-04T01:30:00Z',
  timezone: 'Asia/Tokyo',
  status: 'PUBLISHED',
  visibility: 'PUBLIC',
  groups: [{ id: 'g1', name: 'Groupe A', time: '08:00', leader: null }],
  tags: [{ id: 'tag1' }],
} as unknown as RideDto

describe('templateLastRideParams (WEB-419)', () => {
  it('asks for the rides of the template by its id, never by a name', () => {
    expect(templateLastRideParams('t1')).toMatchObject({
      template: 't1',
      type: 'RIDE',
      when: 'PAST',
    })
    expect(templateLastRideParams('t1')).not.toHaveProperty('search')
  })
})

describe('useTemplateLastRides (WEB-419)', () => {
  it('loads anew for another template, without the rides of the previous one', async () => {
    // No answer comes but the ones seeded
    const qc = new QueryClient({
      defaultOptions: { queries: { staleTime: Infinity, retry: false } },
    })
    const seed = (id: string, ride: string) =>
      qc.setQueryData(getListPublicationsQueryKey('velo', templateLastRideParams(id)), {
        publications: [{ id: ride, type: 'RIDE' }],
        total: 1,
      } as unknown as PublicationListResponse)
    seed('t1', 'r1')
    const { result, rerender } = renderHook(({ id }) => useTemplateLastRides('velo', id), {
      initialProps: { id: 't1' as string | undefined },
      wrapper: ({ children }: { children: ReactNode }) =>
        createElement(QueryClientProvider, { client: qc }, children),
    })
    expect(result.current.rides.map((r) => r.id)).toEqual(['r1'])

    rerender({ id: 't2' })
    expect(result.current).toEqual({ rides: [], loading: true })
    act(() => {
      seed('t2', 'r2')
    })
    await waitFor(() => expect(result.current.rides.map((r) => r.id)).toEqual(['r2']))

    // A date is named: nothing to read, nothing to wait for
    rerender({ id: undefined })
    expect(result.current).toEqual({ rides: [], loading: false })
  })
})

describe('rideToRequest', () => {
  it('reads the dates in the ride’s zone', () => {
    const request = rideToRequest(RIDE)
    expect(request.dateTime).toBe('2026-10-11T08:00:00')
    expect(request.publishAt).toBe('2026-10-04T10:30:00')
    // A group's time already is a wall time of that zone.
    expect(request.groups?.[0].time).toBe('08:00')
  })

  it('leaves an absent publishAt absent', () => {
    expect(rideToRequest({ ...RIDE, publishAt: undefined }).publishAt).toBeUndefined()
  })
})

describe('practice of a group', () => {
  const withPractice = {
    ...RIDE,
    groups: [
      { id: 'g1', name: 'Gravel', time: '08:00', practice: 'GRAVEL' },
      { id: 'g2', name: 'Libre', time: '08:30' },
    ],
  } as unknown as RideDto

  it('goes through rideToRequest, an absent one staying absent', () => {
    const groups = rideToRequest(withPractice).groups
    expect(groups?.[0].practice).toBe('GRAVEL')
    expect(groups?.[1].practice).toBeUndefined()
  })

  it('goes through rideStatusRequest: publishing must not clear it', () => {
    const groups = rideStatusRequest(withPractice, 'PUBLISHED').groups
    expect(groups?.[0].practice).toBe('GRAVEL')
    expect(groups?.[1].practice).toBeUndefined()
  })
})

describe('rideStatusRequest', () => {
  it('keeps the wall times in the ride’s zone and drops the tags', () => {
    const request = rideStatusRequest(RIDE, 'CANCELLED')
    expect(request.status).toBe('CANCELLED')
    expect(request.dateTime).toBe('2026-10-11T08:00:00')
    expect(request.publishAt).toBe('2026-10-04T10:30:00')
    expect(request.tagIds).toBeUndefined()
  })
})

describe('prefetchCreateRideForm', () => {
  const run = (search: string) =>
    prefetchCreateRideForm(new QueryClient(), 'velo', new URL(`https://x.test/rides/new${search}`))
  const names = () => calls.names.map((c) => c[0])

  beforeEach(() => {
    calls.names = []
    calls.ride = undefined
  })

  it('reads the two lists of the base screen on a bare address, with the hooks’ params', async () => {
    await run('')
    expect(calls.names).toContainEqual(['templates', 'velo', BASE_TEMPLATES_PARAMS])
    expect(calls.names).toContainEqual(['publications', 'velo', recentRidesParams(0)])
    expect(names()).not.toContain('ride')
  })

  it('reads the past rides of the template the base screen opens on', async () => {
    await run('')
    expect(calls.names).toContainEqual(['publications', 'velo', templateLastRideParams('t1')])
  })

  describe('the base named by ?base= (WEB-270)', () => {
    const last = (id: string) => ['publications', 'velo', templateLastRideParams(id)]

    it('reads the past rides of that template, not of the first', async () => {
      await run('?base=template:gravel')
      expect(calls.names).toContainEqual(last('t2'))
      expect(calls.names).not.toContainEqual(last('t1'))
    })

    it('reads nothing more for a blank ride, nor for a ride of the page shown', async () => {
      for (const base of ['blank', 'ride:recente']) {
        calls.names = []
        await run(`?base=${base}&p=2`)
        expect(calls.names).toEqual([
          ['templates', 'velo', BASE_TEMPLATES_PARAMS],
          ['publications', 'velo', recentRidesParams(2)],
        ])
      }
    })

    it('reads a ride of another page', async () => {
      calls.ride = RIDE
      await run('?base=ride:ancienne')
      expect(calls.names).toContainEqual(['ride', 'velo', 'ancienne'])
      expect(calls.names).not.toContainEqual(last('t1'))
    })

    it('falls back on the first template when the base is gone, as the screen does', async () => {
      for (const base of ['ride:disparue', 'template:disparu']) {
        calls.names = []
        await run(`?base=${base}`)
        expect(calls.names).toContainEqual(last('t1'))
      }
    })
  })

  it('reads only the template named by ?template=', async () => {
    await run('?template=social')
    expect(calls.names).toContainEqual(['template', 'velo', 'social'])
    expect(names()).not.toContain('templates')
    expect(names()).not.toContain('publications')
  })

  it('reads the template’s past rides for its day, unless ?date= names one (WEB-408)', async () => {
    const seeded = () => {
      const qc = new QueryClient()
      qc.setQueryData(getGetTemplateQueryKey('velo', 'social'), {
        id: 't1',
        name: 'Social',
        groups: [] as RideTemplateDto['groups'],
      } as RideTemplateDto)
      return qc
    }
    const past = ['publications', 'velo', templateLastRideParams('t1')]
    const url = 'https://x.test/rides/new?template=social'
    await prefetchCreateRideForm(seeded(), 'velo', new URL(url))
    expect(calls.names).toContainEqual(past)
    calls.names = []
    await prefetchCreateRideForm(seeded(), 'velo', new URL(`${url}&date=2026-12-12T09:30`))
    expect(calls.names).not.toContainEqual(past)
  })

  it('reads the routes the template’s groups keep, with and without ?date= (API-339)', async () => {
    const url = 'https://x.test/rides/new?template=social'
    for (const address of [url, `${url}&date=2026-12-12T09:30`]) {
      calls.bulk = []
      const qc = new QueryClient()
      qc.setQueryData(getGetTemplateQueryKey('velo', 'social'), {
        id: 't1',
        name: 'Social',
        groups: [{ routeSlug: 'monts' }, {}, { routeSlug: 'lac' }],
      } as unknown as RideTemplateDto)
      await prefetchCreateRideForm(qc, 'velo', new URL(address))
      expect(calls.bulk).toEqual([['lac', 'monts']])
    }
  })

  it('reads the ride of ?from=, and the templates only when it has one', async () => {
    calls.ride = { ...RIDE, templateId: undefined }
    await run('?from=sortie')
    expect(calls.names).toContainEqual(['ride', 'velo', 'sortie'])
    expect(names()).not.toContain('templates')

    calls.names = []
    calls.ride = { ...RIDE, templateId: 't1' }
    await run('?from=sortie')
    expect(calls.names).toContainEqual(['templates', 'velo', BASE_TEMPLATES_PARAMS])
  })

  it('seeds the very entries the screen’s hooks read', async () => {
    const qc = new QueryClient()
    await prefetchCreateRideForm(qc, 'velo', new URL('https://x.test/rides/new'))
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: qc }, children)
    const { result } = renderHook(() => useRideBaseData('velo', 0, true), { wrapper })
    // Served from what the prefetch left, before any request answers.
    expect(result.current.templates.data).toEqual(SEED.templates)
    expect(result.current.recent.data).toEqual(SEED.publications)
  })

  it('reads nothing of the base for ?blank=1', async () => {
    await run('?blank=1')
    expect(names()).toEqual([])
  })
})

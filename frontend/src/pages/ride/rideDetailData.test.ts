import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createElement, type ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { RideDto, RideGroupDto, RideWeatherDto } from '@/api/dto'
import {
  getGetRideParticipantsQueryKey,
  getGetRideQueryKey,
  getGetRideStoriesQueryKey,
  getGetRideWeatherQueryKey,
} from '@/api/endpoints/rides/rides'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import {
  groupParticipantsParams,
  participantsPageParams,
} from '@/hooks/filters/groupParticipantFilters'
import { paths } from '@/config/paths'
import { okWeather, weatherLeg } from '@/test/weatherFixtures'

// Every request the prefetch makes, answered from `responses` by URL.
const requests = vi.hoisted(() => ({
  urls: [] as string[],
  responses: {} as Record<string, unknown>,
}))
vi.mock('@/lib/axiosInstance', () => ({
  axiosMutator: (config: { url: string }) => {
    requests.urls.push(config.url)
    return Promise.resolve(requests.responses[config.url] ?? {})
  },
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: { getState: () => ({ isAuthenticated: false }) },
  selectIsPlatformAdmin: () => false,
}))

import {
  allGroupsPath,
  leavesGroupPage,
  ownLeg,
  prefetchRideDetail,
  prefetchRideMap,
  readsStories,
  showsStories,
  useRideStories,
  shownGroup,
  soloGroup,
} from './rideDetailData'

const g = (id: string) => ({ id, name: id }) as RideGroupDto
/** The backend's answers for a member, and for a reader outside the team (docs/LEDGER_*.md WEB-166). */
const MEMBER = { canEdit: false, canDelete: false, canComment: true, canSeeParticipants: true }
const OUTSIDER = { canEdit: false, canDelete: false, canComment: false, canSeeParticipants: false }
const OPEN_TEAM = { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true }
const ride = (groups: RideGroupDto[], permissions: object = OUTSIDER, team: object = OPEN_TEAM) =>
  ({ slug: 'sortie', groups, permissions, team }) as unknown as RideDto

describe('a solo ride (WEB-79)', () => {
  it('is a ride with exactly one group', () => {
    expect(soloGroup(ride([]))).toBeUndefined()
    expect(soloGroup(ride([g('g1')]))?.id).toBe('g1')
    expect(soloGroup(ride([g('g1'), g('g2')]))).toBeUndefined()
    expect(soloGroup(undefined)).toBeUndefined()
  })

  it('has no group page, nor has a ride without groups', () => {
    expect(leavesGroupPage(ride([]))).toBe(true)
    expect(leavesGroupPage({ slug: 'sortie' } as RideDto)).toBe(true)
    expect(leavesGroupPage(ride([g('g1')]))).toBe(true)
    expect(leavesGroupPage(ride([g('g1'), g('g2')]))).toBe(false)
  })
})

describe('ownLeg: the leg the ride page unrolls (WEB-79)', () => {
  const weather = (legs: RideWeatherDto['legs']) => ({ ...okWeather, legs })

  it("is a ride without groups' single leg", () => {
    expect(ownLeg(ride([]), weather([weatherLeg(undefined)]))?.groupId).toBeUndefined()
    expect(ownLeg(ride([]), weather([weatherLeg(undefined)]))).toBeTruthy()
  })

  it("is a solo ride's group leg", () => {
    expect(ownLeg(ride([g('g1')]), weather([weatherLeg('g1')]))?.groupId).toBe('g1')
  })

  it('is none for a leg of another group, or with several groups', () => {
    expect(ownLeg(ride([g('g1')]), weather([weatherLeg('g9')]))).toBeUndefined()
    expect(ownLeg(ride([g('g1'), g('g2')]), okWeather)).toBeUndefined()
    expect(ownLeg(ride([g('g1')]), undefined)).toBeUndefined()
  })
})

describe('readsStories: what was written after the ride (API-347)', () => {
  const now = Date.parse('2026-12-26T12:00:00Z')
  const at = (id: string, startAt: string) => ({ ...g(id), startAt })
  const LEFT = at('g1', '2026-12-26T08:00:00Z')
  const TO_COME = at('g2', '2026-12-26T14:00:00Z')
  const published = (groups: RideGroupDto[], permissions: object = MEMBER) =>
    ({ ...ride(groups, permissions), status: 'PUBLISHED' }) as RideDto

  it('is read once one group has left, by who may see the names', () => {
    expect(readsStories(published([LEFT, TO_COME]), now)).toBe(true)
    expect(readsStories(published([LEFT]), now)).toBe(true)
  })

  it('is never read by a visitor or a reader outside the team', () => {
    expect(readsStories(published([LEFT], OUTSIDER), now)).toBe(false)
  })

  it('is not read before a group has left, nor without groups or a ride', () => {
    expect(readsStories(published([TO_COME]), now)).toBe(false)
    expect(readsStories(published([]), now)).toBe(false)
    expect(readsStories(undefined, now)).toBe(false)
  })

  it.each(['CANCELLED', 'DRAFT'])('is not read on a %s ride', (status) => {
    expect(readsStories({ ...published([LEFT]), status } as RideDto, now)).toBe(false)
  })

  it('is shown whatever the clock says: what was rendered hydrates as it is', () => {
    expect(showsStories(published([TO_COME]))).toBe(true)
    expect(showsStories(published([LEFT], OUTSIDER))).toBe(false)
    expect(showsStories({ ...published([LEFT]), status: 'CANCELLED' } as RideDto)).toBe(false)
  })

  describe('useRideStories', () => {
    const later = published([at('g1', '2999-01-01T08:00:00Z')])
    const render = (queryClient: QueryClient, dto: RideDto) =>
      renderHook(() => useRideStories('np', 'sortie', dto), {
        wrapper: ({ children }: { children: ReactNode }) =>
          createElement(QueryClientProvider, { client: queryClient }, children),
      })

    it('keeps the server’s read, and reads it again, on a clock running behind', () => {
      requests.urls = []
      const queryClient = new QueryClient()
      queryClient.setQueryData(getGetRideStoriesQueryKey('np', 'sortie'), { groups: [] })
      const { result } = render(queryClient, later)
      expect(result.current.data).toEqual({ groups: [] })
      expect(requests.urls.filter((u) => u.endsWith('/stories'))).toHaveLength(1)
    })

    it('asks nothing before a group has left, with nothing cached', () => {
      requests.urls = []
      render(new QueryClient(), later)
      expect(requests.urls).toHaveLength(0)
    })
  })

  it('is prefetched under the same rule', async () => {
    const url = new URL('https://pedalons.fr/equipes/np/sorties/sortie')
    requests.responses['/api/teams/np'] = { slug: 'np' }
    for (const [dto, expected] of [
      [published([LEFT], MEMBER), 1],
      [published([LEFT], OUTSIDER), 0],
      [{ ...published([LEFT], MEMBER), status: 'CANCELLED' }, 0],
    ] as const) {
      requests.urls = []
      requests.responses['/api/teams/np/rides/sortie'] = dto
      await prefetchRideDetail(new QueryClient(), 'np', 'sortie', url)
      expect(requests.urls.filter((u) => u.endsWith('/stories'))).toHaveLength(expected)
    }
  })
})

describe('prefetchRideDetail', () => {
  beforeEach(() => {
    requests.urls = []
    requests.responses = {}
  })

  it("prefetches a solo ride's participants under the list's key, filters from the URL", async () => {
    requests.responses['/api/teams/np/rides/sortie'] = ride([g('g1')], MEMBER)
    requests.responses['/api/teams/np'] = { slug: 'np', role: 'MEMBER' }
    const queryClient = new QueryClient()
    await prefetchRideDetail(
      queryClient,
      'np',
      'sortie',
      new URL('https://pedalons.fr/equipes/np/sorties/sortie?q=col&p=2')
    )
    const key = getGetRideParticipantsQueryKey(
      'np',
      'sortie',
      groupParticipantsParams('g1', { search: 'col', page: 2 })
    )
    expect(queryClient.getQueryState(key)?.status).toBe('success')
    expect(requests.urls.filter((u) => u.endsWith('/participants'))).toHaveLength(1)
  })

  it('reads no participants for a non-member: names are members-only (API-144)', async () => {
    requests.responses['/api/teams/np/rides/sortie'] = ride([g('g1')])
    requests.responses['/api/teams/np'] = { slug: 'np' }
    await prefetchRideDetail(
      new QueryClient(),
      'np',
      'sortie',
      new URL('https://pedalons.fr/equipes/np/sorties/sortie')
    )
    expect(requests.urls.filter((u) => u.endsWith('/participants'))).toHaveLength(0)
  })

  it("never asks for a team the ride says is closed — a private team's public ride (WEB-166)", async () => {
    requests.responses['/api/teams/np/rides/sortie'] = ride([g('g1')], OUTSIDER, {
      ...OPEN_TEAM,
      visibility: 'TEAM',
      accessible: false,
    })
    const queryClient = new QueryClient()
    await prefetchRideDetail(
      queryClient,
      'np',
      'sortie',
      new URL('https://pedalons.fr/equipes/np/sorties/sortie')
    )
    expect(queryClient.getQueryState(getGetRideQueryKey('np', 'sortie'))?.status).toBe('success')
    expect(requests.urls).not.toContain('/api/teams/np')
    expect(queryClient.getQueryState(getGetTeamQueryKey('np'))).toBeUndefined()
    expect(requests.urls.some((u) => u.endsWith('/comments'))).toBe(false)
  })

  it('reads the team behind the ride when the ride says it answers', async () => {
    requests.responses['/api/teams/np/rides/sortie'] = ride([g('g1')], MEMBER)
    const queryClient = new QueryClient()
    await prefetchRideDetail(
      queryClient,
      'np',
      'sortie',
      new URL('https://pedalons.fr/equipes/np/sorties/sortie')
    )
    expect(queryClient.getQueryState(getGetTeamQueryKey('np'))?.status).toBe('success')
  })

  it("prefetches the whole ride's participants for a ride with several groups", async () => {
    requests.responses['/api/teams/np/rides/sortie'] = ride([g('g1'), g('g2')], MEMBER)
    requests.responses['/api/teams/np'] = { slug: 'np', role: 'MEMBER' }
    const queryClient = new QueryClient()
    await prefetchRideDetail(
      queryClient,
      'np',
      'sortie',
      new URL('https://pedalons.fr/equipes/np/sorties/sortie?q=col')
    )
    const key = getGetRideParticipantsQueryKey('np', 'sortie', participantsPageParams('col', 0))
    expect(queryClient.getQueryState(key)?.status).toBe('success')
    expect(requests.urls.filter((u) => u.endsWith('/participants'))).toHaveLength(1)
  })

  describe('a ride of several groups opened on one (WEB-310)', () => {
    const run = (
      path: string,
      groupId?: string,
      permissions: object = MEMBER,
      registeredGroupId?: string
    ) => {
      requests.urls = []
      requests.responses['/api/teams/np/rides/sortie'] = {
        ...ride([g('g1'), g('g2')], permissions),
        registeredGroupId,
      }
      requests.responses['/api/teams/np'] = { slug: 'np', role: 'MEMBER' }
      const queryClient = new QueryClient()
      return prefetchRideDetail(
        queryClient,
        'np',
        'sortie',
        new URL(`https://pedalons.fr${path}`),
        groupId
      ).then(() => queryClient)
    }
    const key = (groupId: string) =>
      getGetRideParticipantsQueryKey(
        'np',
        'sortie',
        groupParticipantsParams(groupId, { search: 'col', page: 0 })
      )

    it("reads the participants of the URL's group", async () => {
      const queryClient = await run('/equipes/np/sorties/sortie/groupes/g2?q=col', 'g2')
      expect(queryClient.getQueryState(key('g2'))?.status).toBe('success')
      expect(requests.urls.filter((u) => u.endsWith('/participants'))).toHaveLength(1)
    })

    it("reads the reader's group at the ride's bare URL", async () => {
      const queryClient = await run('/equipes/np/sorties/sortie?q=col', undefined, MEMBER, 'g1')
      expect(queryClient.getQueryState(key('g1'))?.status).toBe('success')
    })

    it('reads the whole ride with ?vue=tous, whatever the registration', async () => {
      const queryClient = await run(
        '/equipes/np/sorties/sortie?vue=tous&q=col',
        undefined,
        MEMBER,
        'g1'
      )
      expect(
        queryClient.getQueryState(
          getGetRideParticipantsQueryKey('np', 'sortie', participantsPageParams('col', 0))
        )?.status
      ).toBe('success')
    })

    it('makes no /participants request for a non-member at a group URL (API-144)', async () => {
      await run('/equipes/np/sorties/sortie/groupes/g1', 'g1', OUTSIDER)
      expect(requests.urls.some((u) => u.endsWith('/participants'))).toBe(false)
    })
  })
})

describe('shownGroup (WEB-310)', () => {
  const two = { ...ride([g('g1'), g('g2')]), registeredGroupId: 'g2' } as RideDto
  const none = new URLSearchParams()

  it("is the URL's group, before the reader's", () => {
    expect(shownGroup(two, 'g1', none)?.id).toBe('g1')
  })

  it('is all of them for a group the ride no longer has', () => {
    expect(shownGroup(two, 'gone', none)).toBeUndefined()
  })

  it("is the reader's group at the bare URL, all of them with ?vue=tous", () => {
    expect(shownGroup(two, undefined, none)?.id).toBe('g2')
    expect(shownGroup(two, undefined, new URLSearchParams('vue=tous'))).toBeUndefined()
  })

  it('is all of them for a reader registered nowhere', () => {
    expect(shownGroup(ride([g('g1'), g('g2')]), undefined, none)).toBeUndefined()
  })

  it('is none for a ride of at most one group, whatever the URL says', () => {
    const solo = { ...ride([g('g1')]), registeredGroupId: 'g1' } as RideDto
    expect(shownGroup(solo, 'g1', none)).toBeUndefined()
    expect(shownGroup(ride([]), 'g1', none)).toBeUndefined()
    expect(shownGroup(undefined, undefined, none)).toBeUndefined()
  })
})

describe('allGroupsPath (WEB-310)', () => {
  it("is the ride's URL with ?vue=tous", () => {
    expect(allGroupsPath('np', 'sortie')).toBe(`${paths.ride('np', 'sortie')}?vue=tous`)
  })
})

describe('prefetchRideMap (WEB-118)', () => {
  beforeEach(() => {
    requests.urls = []
    requests.responses = {}
  })

  it("reads the ride page's keys — ride, weather, then the team and the routes — and nothing else", async () => {
    requests.responses['/api/teams/np/rides/sortie'] = {
      slug: 'sortie',
      groups: [{ id: 'g1', routeSlug: 'col' }],
      team: OPEN_TEAM,
      permissions: MEMBER,
    }
    const queryClient = new QueryClient()
    await prefetchRideMap(queryClient, 'np', 'sortie')
    expect(queryClient.getQueryState(getGetTeamQueryKey('np'))?.status).toBe('success')
    expect(queryClient.getQueryState(getGetRideQueryKey('np', 'sortie'))?.status).toBe('success')
    expect(queryClient.getQueryState(getGetRideWeatherQueryKey('np', 'sortie'))?.status).toBe(
      'success'
    )
    expect(requests.urls.some((u) => u.includes('/routes/bulk'))).toBe(true)
    // No comments, participants nor GPS services: the map mounts none of them
    expect(requests.urls.some((u) => u.endsWith('/comments'))).toBe(false)
    expect(requests.urls.some((u) => u.endsWith('/participants'))).toBe(false)
    expect(requests.urls.some((u) => u.includes('gps'))).toBe(false)
  })
})

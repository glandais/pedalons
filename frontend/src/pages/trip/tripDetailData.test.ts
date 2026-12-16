import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import type { TripDto } from '@/api/dto'
import { getGetRouteQueryKey } from '@/api/endpoints/routes/routes'
import { getListTripStageCommentsQueryKey } from '@/api/endpoints/trip-stage-comments/trip-stage-comments'
import { getListTripCommentsQueryKey } from '@/api/endpoints/trip-comments/trip-comments'
import { getGetTripParticipantsQueryKey } from '@/api/endpoints/trips/trips'
import { participantsPageParams } from '@/hooks/filters/groupParticipantFilters'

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

import { prefetchTripDetail, soloTripRoute, stageRouteSlug, tripRouteSlugs } from './tripDetailData'

const MEMBER = { canEdit: false, canDelete: false, canComment: true, canSeeParticipants: true }
const OUTSIDER = { canEdit: false, canDelete: false, canComment: false, canSeeParticipants: false }
const OPEN_TEAM = { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true }
const stage = (slug: string, route?: string, permissions: object = MEMBER) => ({
  id: slug,
  slug,
  route: route ? { slug: route } : undefined,
  permissions,
})
const trip = (
  permissions: object = MEMBER,
  stages = [stage('etape-1', 'aller'), stage('etape-2')]
) =>
  ({
    slug: 'voyage',
    permissions,
    team: OPEN_TEAM,
    stages,
    participantCount: 3,
  }) as unknown as TripDto

const URL_ = new URL('https://pedalons.fr/equipes/np/voyages/voyage')
const KEY = { trip: getListTripCommentsQueryKey('np', 'voyage') }
const stageThread = (slug: string) => getListTripStageCommentsQueryKey('np', slug)
const has = (qc: QueryClient, key: readonly unknown[]) =>
  qc
    .getQueryCache()
    .findAll()
    .some((q) => q.queryKey[0] === key[0])

async function run(t: TripDto, stageSlug?: string) {
  requests.responses['/api/teams/np/trips/voyage'] = t
  requests.responses['/api/teams/np'] = { slug: 'np', role: 'MEMBER' }
  const qc = new QueryClient()
  await prefetchTripDetail(qc, 'np', 'voyage', URL_, stageSlug)
  return qc
}

describe('stageRouteSlug', () => {
  it('finds the stage route, none for an unknown stage or a stage without route', () => {
    expect(stageRouteSlug(trip(), 'etape-1')).toBe('aller')
    expect(stageRouteSlug(trip(), 'inconnue')).toBeUndefined()
    expect(stageRouteSlug(trip(), 'etape-2')).toBeUndefined()
    expect(stageRouteSlug(undefined, 'etape-1')).toBeUndefined()
  })
})

describe('tripRouteSlugs and soloTripRoute (WEB-329)', () => {
  const own = (stages: ReturnType<typeof stage>[]) =>
    ({ ...trip(MEMBER, stages), routeSlug: 'propre' }) as unknown as TripDto

  it("are the stages' routes, not the trip's own, as soon as it has stages", () => {
    expect(tripRouteSlugs(own([stage('a', 'zeta'), stage('b', 'alpha')]))).toEqual([
      'alpha',
      'zeta',
    ])
    expect(tripRouteSlugs(own([]))).toEqual(['propre'])
  })

  it("draws a trip of one stage on its stage's route even when the trip has its own", () => {
    expect(soloTripRoute(own([stage('a', 'etape')]))).toEqual({
      routeSlug: 'etape',
      stage: expect.objectContaining({ slug: 'a' }),
    })
    expect(soloTripRoute(own([]))).toEqual({ routeSlug: 'propre' })
  })
})

describe('prefetchTripDetail', () => {
  beforeEach(() => {
    requests.urls = []
    requests.responses = {}
  })

  it("reads the trip's thread and no single route without a stage", async () => {
    const qc = await run(trip())
    expect(has(qc, KEY.trip)).toBe(true)
    expect(requests.urls.some((u) => u.includes('/stages/'))).toBe(false)
    expect(requests.urls).not.toContain('/api/teams/np/routes/aller')
  })

  it("reads the stage's thread and route, not the trip's thread, on a stage's address", async () => {
    const qc = await run(trip(), 'etape-1')
    expect(has(qc, stageThread('etape-1'))).toBe(true)
    expect(has(qc, KEY.trip)).toBe(false)
    expect(qc.getQueryState(getGetRouteQueryKey('np', 'aller'))?.status).toBe('success')
    expect(requests.urls.filter((u) => u === '/api/teams/np/routes/aller')).toHaveLength(1)
    // The people are read as on « Tous »
    const key = getGetTripParticipantsQueryKey('np', 'voyage', participantsPageParams('', 0))
    expect(qc.getQueryState(key)?.status).toBe('success')
  })

  it('reads no thread for a reader who is not a member', async () => {
    const qc = await run(trip(OUTSIDER, [stage('etape-1', 'aller', OUTSIDER)]), 'etape-1')
    expect(has(qc, stageThread('etape-1'))).toBe(false)
    expect(has(qc, KEY.trip)).toBe(false)
  })

  it("falls back to the trip's thread for an unknown stage", async () => {
    const qc = await run(trip(), 'inconnue')
    expect(has(qc, KEY.trip)).toBe(true)
    expect(requests.urls).not.toContain('/api/teams/np/routes/aller')
  })

  it('reads no single route for a stage without a route', async () => {
    const qc = await run(trip(), 'etape-2')
    expect(has(qc, stageThread('etape-2'))).toBe(true)
    expect(requests.urls.some((u) => /\/routes\/[^/]+$/.test(u) && !u.endsWith('/bulk'))).toBe(
      false
    )
  })
})

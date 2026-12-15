import { describe, expect, it } from 'vitest'
import type { TFunction } from 'i18next'
import type {
  RetouchedRouteDto,
  RouteRetouchOfferDto,
  RouteRetouchResponse,
  RouteUsageDto,
  Visibility,
  WindDirection,
} from '@/api/dto'
import {
  distanceWindowM,
  lastRidden,
  otherUsages,
  plannerSaveCost,
  releasedSlugs,
  sheetRouteName,
  sheetRouteVisibility,
  sheetRoutesParams,
  targetPractice,
  variantDistancesKm,
  variantSharedM,
  variantSources,
  windVerdict,
  blockVariantTargets,
} from './sheetRoutes'

const t = ((key: string, o?: { date?: string }) =>
  key === 'rides.sheet.routeName.untitled' ? `Sortie du ${o?.date}` : key) as unknown as TFunction

describe('sheetRouteName', () => {
  const base = { dateLabel: '5 déc.', language: 'fr', t }
  it('names the ride and its groups', () => {
    expect(
      sheetRouteName({
        ...base,
        rideName: 'Social ride du samedi',
        groupNames: ['Groupe tranquille'],
      })
    ).toBe('Social ride du samedi – Groupe tranquille')
    expect(
      sheetRouteName({
        ...base,
        rideName: 'Social ride du dimanche',
        groupNames: ['Route 2', 'Route 3'],
      })
    ).toBe('Social ride du dimanche – Route 2 et Route 3')
  })
  it('falls back on the date for a ride without a title', () => {
    expect(sheetRouteName({ ...base, rideName: '  ', groupNames: ['Groupe 1'] })).toBe(
      'Sortie du 5 déc. – Groupe 1'
    )
  })
  it('is cut at 200 characters', () => {
    const name = sheetRouteName({ ...base, rideName: 'x'.repeat(300), groupNames: ['A'] })
    expect(name).toHaveLength(200)
  })
})

describe('sheetRouteVisibility', () => {
  const all: Visibility[] = ['TEAM', 'PUBLIC_UNLISTED', 'PUBLIC']
  it('keeps a private ride private', () => {
    expect(sheetRouteVisibility('TEAM', all, 'TEAM')).toBe('TEAM')
  })
  it('never makes a route PUBLIC', () => {
    expect(sheetRouteVisibility('PUBLIC', all, 'PUBLIC')).toBe('PUBLIC_UNLISTED')
    expect(sheetRouteVisibility('PUBLIC_UNLISTED', all, 'PUBLIC')).toBe('PUBLIC_UNLISTED')
  })
  it('stays within what the team allows', () => {
    expect(sheetRouteVisibility('PUBLIC', ['TEAM'], 'TEAM')).toBe('TEAM')
    expect(sheetRouteVisibility('PUBLIC', ['TEAM', 'PUBLIC'], 'PUBLIC')).toBe('PUBLIC')
    expect(sheetRouteVisibility('PUBLIC', ['TEAM', 'PUBLIC'], 'TEAM')).toBe('TEAM')
  })
})

describe('targetPractice', () => {
  const groups = [{ practice: 'ROAD' }, { practice: 'ROAD' }, { practice: 'GRAVEL' }] as const
  it('is the shared practice, else none', () => {
    expect(targetPractice([...groups], { indices: [0, 1] })).toBe('ROAD')
    expect(targetPractice([...groups], { indices: [0, 2] })).toBeUndefined()
    expect(targetPractice([...groups], { indices: [] })).toBeUndefined()
  })
})

const offer = (over: Partial<RouteRetouchOfferDto> = {}): RouteRetouchOfferDto => ({
  available: true,
  operations: ['RESIZE'],
  originalDistanceM: 84_000,
  minDistanceKm: 58.8,
  maxDistanceKm: 109.2,
  minChangeKm: 1,
  ...over,
})

describe('variantDistancesKm', () => {
  it('keeps the smallest and the largest round distance under the route', () => {
    expect(variantDistancesKm(offer(), 'METRIC')).toEqual([60, 70])
  })
  it('proposes nothing without RESIZE or when unavailable', () => {
    expect(variantDistancesKm(offer({ operations: ['MOVE_END'] }), 'METRIC')).toEqual([])
    expect(variantDistancesKm(offer({ available: false, operations: [] }), 'METRIC')).toEqual([])
  })
  it('steps by 5 under 40 of the unit shown', () => {
    expect(
      variantDistancesKm(offer({ originalDistanceM: 36_000, minDistanceKm: 25.2 }), 'METRIC')
    ).toEqual([30])
  })
  it('works in miles and gives kilometres', () => {
    // 84 km = 52.2 mi: 40 and 50 mi are the multiples of 10 in [36.5, 47.1] -> 40 only
    expect(variantDistancesKm(offer(), 'IMPERIAL')).toEqual([64.4])
    // UK counts in miles too (API-103)
    expect(variantDistancesKm(offer(), 'UK')).toEqual([64.4])
  })
})

describe('windVerdict', () => {
  it('reads the gap in sectors', () => {
    expect(windVerdict('WEST', 'WEST')).toBe('suited')
    expect(windVerdict('WEST', 'NORTH_WEST')).toBe('suited')
    expect(windVerdict('WEST', 'NORTH')).toBe('cross')
    expect(windVerdict('WEST', 'EAST')).toBe('unsuited')
  })
  it('goes round the compass', () => {
    expect(windVerdict('NORTH_WEST', 'NORTH')).toBe('suited')
    expect(windVerdict('NORTH_WEST', 'NORTH_EAST')).toBe('cross')
  })
  it('says nothing when a side is missing', () => {
    expect(windVerdict(undefined, 'WEST')).toBeUndefined()
    expect(windVerdict('WEST' as WindDirection, undefined)).toBeUndefined()
  })
})

describe('lastRidden', () => {
  const now = new Date('2026-12-02T12:00:00Z').getTime()
  it('tells never only to those who see it', () => {
    expect(lastRidden(undefined, now, true)).toEqual({ kind: 'never' })
    expect(lastRidden(undefined, now, false)).toBeUndefined()
  })
  it('tells the future, this week, weeks, over a year', () => {
    expect(lastRidden('2026-12-12T08:00:00Z', now, true)).toEqual({
      kind: 'future',
      date: '2026-12-12T08:00:00Z',
    })
    expect(lastRidden('2026-12-01T08:00:00Z', now, true)).toEqual({ kind: 'thisWeek' })
    expect(lastRidden('2026-09-30T08:00:00Z', now, true)).toEqual({ kind: 'weeks', weeks: 9 })
    expect(lastRidden('2025-10-01T08:00:00Z', now, true)).toEqual({ kind: 'overYear' })
  })
})

describe('sheetRoutesParams', () => {
  const start = { lat: 45.7, lng: 4.8 }
  it('asks for the routes leaving the start, least recently ridden first', () => {
    expect(sheetRoutesParams({ start, sort: 'reuse', canSortByLastUsed: true, page: 0 })).toEqual({
      page: 0,
      size: 10,
      excludeDeleted: true,
      view: 'COMPACT',
      nearLat: 45.7,
      nearLon: 4.8,
      nearRadius: 300,
      nearType: 'START',
      sortBy: 'LAST_USED',
      sortDir: 'ASC',
    })
  })
  it('sorts by the latest modified, and falls back to it without the right to sort by last use', () => {
    const recent = sheetRoutesParams({ start, sort: 'recent', canSortByLastUsed: true, page: 0 })
    expect(recent).toMatchObject({ sortBy: 'DATE_TIME', sortDir: 'DESC' })
    const denied = sheetRoutesParams({ start, sort: 'reuse', canSortByLastUsed: false, page: 0 })
    expect(denied).toMatchObject({ sortBy: 'DATE_TIME', sortDir: 'DESC' })
  })
  it('adds the union of the practices, the distance window, the wind, the search and the page', () => {
    const p = sheetRoutesParams({
      start,
      practices: ['GRAVEL', 'MTB', 'GRAVEL'],
      targetM: 60_000,
      wind: 'WEST',
      search: ' lac ',
      sort: 'recent',
      canSortByLastUsed: false,
      page: 2,
    })
    expect(p.surfaceType).toEqual(['GRAVEL', 'MIXED', 'MTB'])
    expect(p.minDistance).toBe(51_000)
    expect(p.maxDistance).toBe(69_000)
    expect(p.windDirection).toBe('WEST')
    expect(p.search).toBe('lac')
    expect(p.page).toBe(2)
  })
  it('sets no filter when none is chosen', () => {
    const p = sheetRoutesParams({
      start,
      practices: [],
      search: '  ',
      sort: 'recent',
      canSortByLastUsed: false,
      page: 0,
    })
    for (const key of ['surfaceType', 'windDirection', 'search', 'minDistance']) {
      expect(p).not.toHaveProperty(key)
    }
  })
  it('covers the whole library, without proximity, while the ride has no start', () => {
    const p = sheetRoutesParams({ sort: 'recent', canSortByLastUsed: false, page: 0 })
    for (const key of ['nearLat', 'nearLon', 'nearRadius', 'nearType']) {
      expect(p).not.toHaveProperty(key)
    }
  })
  it('leaves the ride being filled in out of the last use, and nothing without one (WEB-260)', () => {
    const p = sheetRoutesParams({
      start,
      sort: 'reuse',
      canSortByLastUsed: true,
      exceptRideSlug: 'sortie-du-5',
      page: 0,
    })
    expect(p.lastUsedExceptRide).toBe('sortie-du-5')
    const none = sheetRoutesParams({ start, sort: 'reuse', canSortByLastUsed: true, page: 0 })
    expect(none).not.toHaveProperty('lastUsedExceptRide')
  })
  it('takes at least 5 km either side', () => {
    expect(distanceWindowM(20_000)).toEqual({ minDistance: 15_000, maxDistance: 25_000 })
  })
})

describe('plannerSaveCost', () => {
  const quota = (used: number, limit?: number) => ({ used, limit, resetsOn: '2027-01-01' })
  it('is free when unlimited, exempt or unknown', () => {
    expect(plannerSaveCost(quota(5), false)).toEqual({ kind: 'free' })
    expect(plannerSaveCost(quota(25, 20), true)).toEqual({ kind: 'free' })
    expect(plannerSaveCost(undefined, false)).toEqual({ kind: 'free' })
  })
  it('counts what is left, or is spent', () => {
    expect(plannerSaveCost(quota(17, 20), false)).toEqual({
      kind: 'counted',
      limit: 20,
      remaining: 3,
    })
    expect(plannerSaveCost(quota(20, 20), false)).toEqual({ kind: 'spent' })
  })
})

describe('releasedSlugs and otherUsages', () => {
  it('lists the routes that left', () => {
    expect(releasedSlugs(['a', 'a', 'b', undefined], ['a'])).toEqual(['b'])
    expect(releasedSlugs(['a'], ['a', 'b'])).toEqual([])
  })
  const usage = (type: 'RIDE' | 'TRIP', slug: string) => ({ type, slug }) as RouteUsageDto
  it('ignores the ride being edited, keeps a stage', () => {
    expect(otherUsages([usage('RIDE', 'me')], 'me')).toEqual([])
    expect(otherUsages([usage('RIDE', 'other')], 'me')).toHaveLength(1)
    expect(otherUsages([usage('RIDE', 'me'), usage('TRIP', 'me')], 'me')).toHaveLength(1)
  })
})

describe('variantSharedM', () => {
  it('is the kept share of the original', () => {
    expect(
      variantSharedM(
        { originalDistanceM: 80_000 } as RouteRetouchResponse,
        { keptShare: 0.75 } as RetouchedRouteDto
      )
    ).toBe(60_000)
  })
})

describe('variantSources', () => {
  const groups = [{ routeSlug: 'a' }, { routeSlug: 'b' }, { routeSlug: 'b' }, {}]
  const routes = new Map([
    ['a', { distance: 1, surfaceType: 'ROAD' as const }],
    ['b', { distance: 2, surfaceType: 'GRAVEL' as const }],
  ])
  const label = (i: number) => `G${i}`
  it('keeps every route without a practice, one per route', () => {
    expect(variantSources(groups, { indices: [3] }, routes, label).map((s) => s.routeSlug)).toEqual(
      ['a', 'b']
    )
  })
  it('keeps the routes of the practice', () => {
    expect(
      variantSources(groups, { indices: [3] }, routes, label, 'GRAVEL').map((s) => s.routeSlug)
    ).toEqual(['b'])
  })
})

describe('blockVariantTargets (WEB-260)', () => {
  it("lists the block's groups, then those without a route, never another block's", () => {
    const groups = [{ routeSlug: 'a' }, {}, { routeSlug: 'b' }, { routeSlug: 'a' }, {}]
    expect(blockVariantTargets(groups, { indices: [0, 3] })).toEqual([0, 3, 1, 4])
    expect(blockVariantTargets(groups, { indices: [2] })).toEqual([2, 1, 4])
  })

  it('lists the block alone when every group has a route', () => {
    expect(blockVariantTargets([{ routeSlug: 'a' }, { routeSlug: 'b' }], { indices: [1] })).toEqual(
      [1]
    )
  })
})

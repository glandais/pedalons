import { describe, expect, it } from 'vitest'
import type { PlaceDetailDto } from '@/api/dto'
import {
  batchEligible,
  finishVerdict,
  realignedLineage,
  recentFinishes,
  relinkChildren,
} from './sheetFinish'

const place = (id: string, lng = 4.8, lat = 45.7): PlaceDetailDto =>
  ({
    id,
    name: `Lieu ${id}`,
    startPlace: false,
    endPlace: true,
    geometry: { type: 'Point', coordinates: [lng, lat] },
  }) as PlaceDetailDto

describe('recentFinishes (WEB-251)', () => {
  const ride = (start: string, end?: string) => ({
    startPlace: place(start),
    endPlace: end ? place(end) : undefined,
  })

  it('does not rule a place out for good because a loop ended there (WEB-272)', () => {
    const rides = [ride('p', 'p'), ride('s', 'p')]
    expect(recentFinishes(rides, {}).map((p) => p.id)).toEqual(['p'])
  })

  it('keeps distinct finishes in the order of the rides, three at most', () => {
    const rides = [ride('s', 'a'), ride('s', 'b'), ride('s', 'a'), ride('s', 'c'), ride('s', 'd')]
    expect(recentFinishes(rides, {}).map((p) => p.id)).toEqual(['a', 'b', 'c'])
    expect(recentFinishes(rides, {}, 2).map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('skips the loops, the rides without a finish and the ride’s own start', () => {
    const rides = [ride('s', 's'), ride('s'), ride('t', 'x'), ride('s', 'a')]
    expect(recentFinishes(rides, { startPlaceId: 'x' }).map((p) => p.id)).toEqual(['a'])
  })
})

describe('finishVerdict (WEB-251)', () => {
  const start = { lat: 45.7, lng: 4.8 }
  const end = { lat: 45.7, lng: 4.9 }
  // 0.001° of longitude at 45.7° is about 78 m
  const at = (dLng: number) => ({ lat: 45.7, lng: 4.9 + dLng })

  it('says it arrives at 100 m or less, and away beyond', () => {
    expect(finishVerdict({ rideStart: start, rideEnd: end }, at(0.001))?.kind).toBe('arrives')
    const away = finishVerdict({ rideStart: start, rideEnd: end }, at(0.002))
    expect(away?.kind).toBe('away')
    expect(away?.loop).toBe(false)
    expect(away?.distanceM).toBeGreaterThan(100)
  })

  it('names a known place only within 100 m of the route’s end, the nearest one', () => {
    const far = place('far', 4.9 + 0.01)
    const close = place('close', 4.9 + 0.0215)
    const closer = place('closer', 4.9 + 0.0211)
    const ride = { rideStart: start, rideEnd: end }
    const routeEnd = at(0.021)
    expect(finishVerdict(ride, routeEnd, [far])?.near).toBeUndefined()
    expect(finishVerdict(ride, routeEnd, [close, closer, far])?.near?.id).toBe('closer')
  })

  it('compares to the start for a loop', () => {
    const verdict = finishVerdict({ rideStart: start }, { lat: 45.7, lng: 4.9 })
    expect(verdict).toMatchObject({ kind: 'away', loop: true })
    expect(finishVerdict({ rideStart: start }, start)).toMatchObject({
      kind: 'arrives',
      loop: true,
    })
  })

  it('says nothing without a start, without a route end, or for a finish place with no position', () => {
    expect(finishVerdict({ rideEnd: end }, end)).toBeUndefined()
    expect(finishVerdict({ rideStart: start, rideEnd: end }, undefined)).toBeUndefined()
    expect(
      finishVerdict({ rideStart: start, unplacedEnd: 'Café' }, { lat: 46, lng: 5 })
    ).toBeUndefined()
    expect(
      finishVerdict({ rideStart: start, endLoading: true }, { lat: 46, lng: 5 })
    ).toBeUndefined()
  })
})

describe('filiation of a realigned route (WEB-251)', () => {
  const lineage = { parentSlug: 'p', parentName: 'P', sharedM: 61_000 }

  it('keeps the parent and the smaller share', () => {
    expect(realignedLineage(lineage, 58_000)).toEqual({ ...lineage, sharedM: 58_000 })
    expect(realignedLineage(lineage, 70_000)).toEqual(lineage)
    expect(realignedLineage(undefined, 58_000)).toBeUndefined()
  })

  it('moves the variants of the route to its realigned copy', () => {
    const map = new Map([
      ['v1', { parentSlug: 'old', parentName: 'Old', sharedM: 40_000 }],
      ['v2', { parentSlug: 'old', parentName: 'Old', sharedM: 30_000 }],
      ['v3', { parentSlug: 'other', parentName: 'Other', sharedM: 10_000 }],
    ])
    const next = relinkChildren(map, 'old', 'new', 'New', 35_000)
    expect(next.get('v1')).toEqual({ parentSlug: 'new', parentName: 'New', sharedM: 35_000 })
    expect(next.get('v2')).toEqual({ parentSlug: 'new', parentName: 'New', sharedM: 30_000 })
    expect(next.get('v3')).toEqual(map.get('v3'))
  })
})

describe('batchEligible (WEB-251)', () => {
  const rows = [
    { slug: 'a', away: true, offered: true, handled: false },
    { slug: 'a', away: true, offered: true, handled: false },
    { slug: 'b', away: true, offered: false, handled: false },
    { slug: 'c', away: true, offered: true, handled: true },
    { slug: 'd', away: false, offered: true, handled: false },
    { slug: 'e', away: true, offered: true, handled: false },
  ]

  it('keeps the routes ending away, offered and not yet asked or kept, once each', () => {
    expect(batchEligible(rows, false)).toEqual(['a', 'e'])
  })

  it('offers nothing once the quota is spent', () => {
    expect(batchEligible(rows, true)).toEqual([])
  })
})

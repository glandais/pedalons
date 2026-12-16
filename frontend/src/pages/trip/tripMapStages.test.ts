import { describe, expect, it } from 'vitest'
import type { TripDto, TripStageDto } from '@/api/dto'
import { tripMapStages } from './tripMapStages'
import { tripLayerStage } from './tripLayerStage'

const stage = (id: string, route?: string, extra: object = {}) =>
  ({
    id,
    slug: id,
    name: `Stage ${id}`,
    route: route ? { slug: route } : undefined,
    timezone: 'Europe/Paris',
    dateTime: '2026-06-02T08:00:00Z',
    ...extra,
  }) as unknown as TripStageDto

const trip = (stages: TripStageDto[], extra: object = {}) =>
  ({
    id: 't1',
    name: 'Tour',
    status: 'PUBLISHED',
    timezone: 'Europe/Paris',
    dateTime: '2026-06-01T08:00:00Z',
    endDateTime: '2026-06-05T18:00:00Z',
    type: 'TRIP',
    stages,
    ...extra,
  }) as unknown as TripDto

describe('tripMapStages (WEB-329)', () => {
  it('has one item per stage with a route, in the trip order', () => {
    const traces = tripMapStages(trip([stage('a', 'r1'), stage('b'), stage('c', 'r2')]))
    expect(traces.items).toEqual([
      { id: 'a', name: 'Stage a', routeSlug: 'r1' },
      { id: 'c', name: 'Stage c', routeSlug: 'r2' },
    ])
    expect(traces.itemIdByChildId.has('b')).toBe(false)
    expect(traces.indexByChildId.has('b')).toBe(false)
  })

  it('has two items for two stages on the same route', () => {
    const traces = tripMapStages(trip([stage('a', 'r1'), stage('b', 'r1')]))
    expect(traces.items.map((i) => i.id)).toEqual(['a', 'b'])
  })

  it('numbers the stage after one without a route from the routes only', () => {
    const traces = tripMapStages(trip([stage('a', 'r1'), stage('b'), stage('c', 'r2')]))
    expect(traces.indexByChildId.get('c')).toBe(1)
  })

  it("has the trip's own item, and no child, for a trip without stages on its route", () => {
    const traces = tripMapStages(trip([], { routeSlug: 'own' }))
    expect(traces.items).toEqual([{ id: 't1', name: 'Tour', routeSlug: 'own' }])
    expect(traces.itemIdByChildId.size).toBe(0)
  })

  it('draws the stages only when the trip has its own route and stages', () => {
    const traces = tripMapStages(trip([stage('a', 'r1')], { routeSlug: 'own' }))
    expect(traces.items.map((i) => i.id)).toEqual(['a'])
  })

  it('is empty for an undefined trip', () => {
    const traces = tripMapStages(undefined)
    expect(traces.items).toEqual([])
    expect(traces.itemIdByChildId.size).toBe(0)
    expect(traces.indexByChildId.size).toBe(0)
  })
})

describe('tripLayerStage (WEB-329)', () => {
  const now = Date.parse('2026-06-02T10:00:00Z')

  it('gives the shown stage itself when it has a route, none otherwise', () => {
    const a = stage('a', 'r1')
    const b = stage('b')
    const t = trip([a, b])
    expect(tripLayerStage(t, a, now)).toBe(a)
    expect(tripLayerStage(t, b, now)).toBeUndefined()
  })

  it("gives today's stage while the trip is under way", () => {
    const a = stage('a', 'r1', { dateTime: '2026-06-01T08:00:00Z' })
    const b = stage('b', 'r2', { dateTime: '2026-06-02T08:00:00Z' })
    expect(tripLayerStage(trip([a, b]), undefined, now)).toBe(b)
  })

  it("reads the day in the stage's own zone", () => {
    // 22:30Z is already the 3rd in Paris, still the 2nd in Lisbon
    const late = Date.parse('2026-06-02T22:30:00Z')
    const paris = stage('paris', 'r1', {
      timezone: 'Europe/Paris',
      dateTime: '2026-06-02T08:00:00Z',
    })
    const lisbon = stage('lisbon', 'r2', {
      timezone: 'Europe/Lisbon',
      dateTime: '2026-06-02T08:00:00Z',
    })
    expect(tripLayerStage(trip([paris, lisbon]), undefined, late)).toBe(lisbon)
  })

  it("falls back on the first stage with a route when today's has none", () => {
    const a = stage('a', 'r1', { dateTime: '2026-06-01T08:00:00Z' })
    const b = stage('b', undefined, { dateTime: '2026-06-02T08:00:00Z' })
    expect(tripLayerStage(trip([b, a]), undefined, now)).toBe(a)
  })

  it('gives the first stage with a route for a trip not started or cancelled', () => {
    const a = stage('a', 'r1', { dateTime: '2026-06-01T08:00:00Z' })
    const b = stage('b', 'r2', { dateTime: '2026-06-02T08:00:00Z' })
    expect(tripLayerStage(trip([a, b]), undefined, Date.parse('2026-05-01T00:00:00Z'))).toBe(a)
    expect(tripLayerStage(trip([a, b], { status: 'CANCELLED' }), undefined, now)).toBe(a)
  })

  it('is none when no stage has a route', () => {
    expect(tripLayerStage(trip([stage('a')]), undefined, now)).toBeUndefined()
  })
})

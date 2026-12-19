import { describe, expect, it } from 'vitest'
import type { PlaceDetailDto, RouteDetailDto, StageRequest, TripRequest } from '@/api/dto'
import { stageRouteGap, stageTransfers, tripSignature } from './stageLinks'

const point = (lon: number) => ({ type: 'Point', coordinates: [lon, 48] })
const places: Record<string, PlaceDetailDto> = Object.fromEntries(
  [
    { id: 'a', geometry: point(0) },
    { id: 'near-a', geometry: point(0.001) },
    { id: 'b', geometry: point(0.1) },
    { id: 'nowhere' },
  ].map((place) => [place.id, place as unknown as PlaceDetailDto])
)
const route = { slug: 'r', start: point(0), end: point(0.1) } as unknown as RouteDetailDto
const placeOf = (id?: string) => (id ? places[id] : undefined)
const routeOf = (slug?: string) => (slug === 'r' ? route : undefined)
const stage = (over: Partial<StageRequest>) => over as StageRequest

describe('stageTransfers', () => {
  const transfers = (...stages: StageRequest[]) => stageTransfers(stages, placeOf, routeOf)

  it('measures from a finish to the next start, places first, routes otherwise', () => {
    const [first, second] = transfers(stage({ endPlaceId: 'b' }), stage({ startPlaceId: 'a' }))
    expect(first).toBeUndefined()
    expect(second).toBeGreaterThan(7_000)
    expect(transfers(stage({ routeSlug: 'r' }), stage({ routeSlug: 'r' }))[1]).toBeGreaterThan(
      7_000
    )
  })

  it('says nothing under the threshold, nor when one end is unknown', () => {
    expect(transfers(stage({ endPlaceId: 'a' }), stage({ startPlaceId: 'near-a' }))[1]).toBe(
      undefined
    )
    expect(transfers(stage({}), stage({ startPlaceId: 'a' }))[1]).toBeUndefined()
    // A place without a position is not replaced by the route's end: that would be a guess
    expect(
      transfers(stage({ endPlaceId: 'nowhere', routeSlug: 'r' }), stage({ startPlaceId: 'a' }))[1]
    ).toBeUndefined()
  })
})

describe('stageRouteGap', () => {
  it('compares the route to the places the stage names, and only those', () => {
    const gap = stageRouteGap(
      stage({ startPlaceId: 'a', endPlaceId: 'a', routeSlug: 'r' }),
      placeOf,
      routeOf
    )
    expect(gap.start).toBeUndefined()
    expect(gap.end).toBeGreaterThan(7_000)
    // No finish place: not a loop, the route ends where it ends
    expect(stageRouteGap(stage({ startPlaceId: 'a', routeSlug: 'r' }), placeOf, routeOf)).toEqual(
      {}
    )
  })
})

it('does not take the blank lines the editor adds around a text for a change', () => {
  const trip = (markdown: string) =>
    ({
      name: 'x',
      media: { markdown },
      stages: [{ name: 'y', media: { markdown } }],
    }) as unknown as TripRequest
  expect(tripSignature(trip('Bonjour\n'))).toBe(tripSignature(trip('Bonjour')))
  expect(tripSignature(trip('Bonsoir'))).not.toBe(tripSignature(trip('Bonjour')))
})

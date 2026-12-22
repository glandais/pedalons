import { describe, expect, it } from 'vitest'
import { WaypointOrigin, WaypointType, type WaypointDto } from '@/api/dto'
import { computeRoute, createPoint, cumulativeDistances, type Route } from '@/lib/planner'
import {
  locateOnRoute,
  MAX_WAYPOINTS,
  mergeImported,
  placeWaypoints,
  projectOnRoute,
  toWaypointDto,
  toWaypointRequests,
  waypointFromDto,
  waypointFromImport,
  waypointsAfterChange,
  waypointsAfterReverse,
  waypointsBeforeAppend,
  waypointsBeforeExtension,
  type PlannerWaypoint,
} from './plannerWaypoints'

/** A line along the parallel 45 N, every 0.001 degree of longitude (about 79 m). */
function eastward(from: number, to: number): number[][] {
  const out: number[][] = []
  for (let lng = from; lng <= to + 1e-9; lng += 0.001) out.push([+lng.toFixed(6), 45, 100])
  return out
}

function routeOf(coords: number[][]): Route {
  // Every vertex a control point: nothing is simplified away, the tests read the line as drawn
  const route = computeRoute(
    coords.map((c) => {
      const p = createPoint(c[0], c[1], c[2])
      p.manual = true
      return p
    })
  )
  expect(route.points).toHaveLength(coords.length)
  return route
}

const straight = () => routeOf(eastward(5, 5.01))
/** Out to 5.01 and back to 5: the route passes twice by every point of the line. */
const outAndBack = () => routeOf([...eastward(5, 5.01), ...eastward(5, 5.009).reverse()])

const ON = { lng: 5.005 }
// 1 degree of latitude = 111 195 m on the sphere the server uses
const north = (metres: number) => 45 + metres / 111_194.9

function waypoint(over: Partial<PlannerWaypoint> = {}): PlannerWaypoint {
  return {
    key: 'w-x',
    origin: WaypointOrigin.AUTHOR,
    type: WaypointType.CAFE,
    name: 'Café',
    description: '',
    lng: 5.005,
    lat: 45,
    ...over,
  }
}

describe('locateOnRoute (twin of WaypointAnchoring.locate)', () => {
  it('counts a point on the route within 50 m, not beyond', () => {
    const route = straight()
    const cum = cumulativeDistances(route.points)
    const near = locateOnRoute(route, cum, { lng: ON.lng, lat: north(49) })
    const far = locateOnRoute(route, cum, { lng: ON.lng, lat: north(51) })
    expect(near).not.toBeNull()
    expect(near!).toBeCloseTo(cum[cum.length - 1] / 2, -1)
    expect(far).toBeNull()
  })

  it('has no place on a route of fewer than two points', () => {
    const route = straight()
    route.points.length = 1
    expect(locateOnRoute(route, [0], { lng: 5, lat: 45 })).toBeNull()
  })

  it('takes the first passage without a hint, and the nearest one to a hint', () => {
    const route = outAndBack()
    const cum = cumulativeDistances(route.points)
    const p = { lng: 5.005, lat: 45 }
    const first = locateOnRoute(route, cum, p)!
    const second = locateOnRoute(route, cum, p, { distance: 1500 })!
    expect(first).toBeLessThan(cum[cum.length - 1] / 2)
    expect(second).toBeGreaterThan(cum[cum.length - 1] / 2)
    expect(locateOnRoute(route, cum, p, { distance: first + 10 })).toBe(first)
  })

  it('rescales the hint onto the current length when the previous one is known', () => {
    const route = outAndBack()
    const cum = cumulativeDistances(route.points)
    const total = cum[cum.length - 1]
    const p = { lng: 5.005, lat: 45 }
    const second = locateOnRoute(route, cum, p, { distance: 1500 })!
    // 0.75 of a route that was twice shorter: 0.75 of this one, the second passage
    expect(locateOnRoute(route, cum, p, { distance: 0.75 * (total / 2), total: total / 2 })).toBe(
      second
    )
    // the same figure read on this very length points at the first passage
    expect(locateOnRoute(route, cum, p, { distance: 0.25 * total, total })).toBeLessThan(total / 2)
  })

  it('groups the two sides of a vertex into one passage', () => {
    const route = straight()
    const cum = cumulativeDistances(route.points)
    // Right on a vertex: both edges are candidates, a single passage
    const at = locateOnRoute(route, cum, { lng: 5.005, lat: 45 }, { distance: 9999 })!
    expect(at).toBeCloseTo(cum[5], 0)
  })

  it('copes with an edge of no length', () => {
    const route = routeOf([
      [5, 45, 100],
      [5, 45, 100],
      [5.002, 45, 100],
    ])
    const cum = cumulativeDistances(route.points)
    expect(locateOnRoute(route, cum, { lng: 5, lat: 45 })).toBe(0)
  })
})

describe('projectOnRoute', () => {
  it('gives the projection and the distance along the route', () => {
    const route = straight()
    const cum = cumulativeDistances(route.points)
    const at = projectOnRoute(route, cum, { lng: 5.0035, lat: north(30) })!
    expect(at.lat).toBeCloseTo(45, 6)
    expect(at.lng).toBeCloseTo(5.0035, 5)
    expect(at.distance).toBeGreaterThan(cum[3])
    expect(at.distance).toBeLessThan(cum[4])
    expect(at.distance).toBeCloseTo(cum[3] + (cum[4] - cum[3]) / 2, -1)
  })

  it('is null on a route of fewer than two points', () => {
    const route = straight()
    route.points.length = 1
    expect(projectOnRoute(route, [0], { lng: 5, lat: 45 })).toBeNull()
  })
})

describe('placeWaypoints', () => {
  it('places each point on the route, and keeps the far ones off it', () => {
    const route = straight()
    const placed = placeWaypoints(route, [
      waypoint({ key: 'a' }),
      waypoint({ key: 'b', lat: north(80) }),
    ])
    expect(placed.map((w) => w.key)).toEqual(['a', 'b'])
    expect(placed[0].distance).not.toBeNull()
    expect(placed[1].distance).toBeNull()
  })

  it('follows a route that changed: same position, new distance', () => {
    const route = straight()
    const w = waypoint()
    const before = placeWaypoints(route, [w])[0].distance!
    const longer = routeOf([[4.99, 45, 100], ...eastward(5, 5.01)])
    const after = placeWaypoints(longer, [w])[0]
    expect(after.lng).toBe(w.lng)
    expect(after.distance!).toBeGreaterThan(before)
  })
})

describe('mergeImported', () => {
  const author = waypoint({ key: 'a', name: 'Mien' })
  const imported = waypoint({ key: 'i', origin: WaypointOrigin.IMPORTED, id: '1' })
  const fresh = waypoint({ key: 'n', origin: WaypointOrigin.IMPORTED })

  it('replace drops the imported points and keeps the author’s', () => {
    const merged = mergeImported([author, imported], [fresh], 'replace')
    expect(merged.waypoints.map((w) => w.key)).toEqual(['a', 'n'])
    expect(merged.dropped).toBe(0)
  })

  it('append keeps everything', () => {
    const merged = mergeImported([author, imported], [fresh], 'append')
    expect(merged.waypoints.map((w) => w.key)).toEqual(['a', 'i', 'n'])
  })

  it('stops at the 500 a route carries and counts what is left out', () => {
    const many = Array.from({ length: MAX_WAYPOINTS - 1 }, (_, i) => waypoint({ key: `k${i}` }))
    const merged = mergeImported(
      many,
      [fresh, { ...fresh, key: 'n2' }, { ...fresh, key: 'n3' }],
      'append'
    )
    expect(merged.waypoints).toHaveLength(MAX_WAYPOINTS)
    expect(merged.dropped).toBe(2)
  })

  it('returns the same list when nothing changes, so that it is not taken for touched', () => {
    const list = [author]
    expect(mergeImported(list, [], 'replace').waypoints).toBe(list)
    expect(mergeImported(list, [], 'append').waypoints).toBe(list)
  })
})

describe('conversions', () => {
  const dto: WaypointDto = {
    id: '0abc',
    geometry: { type: 'Point', coordinates: [5.005, 45] },
    name: 'Café',
    type: WaypointType.CAFE,
    origin: WaypointOrigin.IMPORTED,
    distance: 400,
  }

  it('waypointFromDto keeps the id, the origin and the hint with the stored length', () => {
    const w = waypointFromDto(dto, 790)
    expect(w).toMatchObject({
      id: '0abc',
      origin: 'IMPORTED',
      type: 'CAFE',
      name: 'Café',
      description: '',
      lng: 5.005,
      lat: 45,
      hint: { distance: 400, total: 790 },
    })
    expect(w.key).toMatch(/^w-/)
    expect(waypointFromDto({ ...dto, distance: undefined }).hint).toBeUndefined()
    expect(waypointFromDto({ ...dto, type: 'FUTURE' as never }).type).toBe('INFO')
  })

  it('waypointFromImport has no id and no hint', () => {
    const w = waypointFromImport({ ...dto, id: undefined, origin: WaypointOrigin.AUTHOR })
    expect(w.id).toBeUndefined()
    expect(w.origin).toBe('IMPORTED')
    expect(w.hint).toBeUndefined()
  })

  it('toWaypointRequests: an existing point sends no origin, a new one its own', () => {
    const [existing, created] = toWaypointRequests([
      {
        ...waypoint({ id: '0abc', origin: WaypointOrigin.IMPORTED, name: '  Café  ' }),
        distance: 123,
      },
      { ...waypoint({ origin: WaypointOrigin.IMPORTED, description: '  ' }), distance: null },
    ])
    expect(existing).toEqual({
      id: '0abc',
      position: { lng: 5.005, lat: 45 },
      type: 'CAFE',
      name: 'Café',
      description: undefined,
      distance: 123,
      origin: undefined,
    })
    expect(created.id).toBeUndefined()
    expect(created.origin).toBe('IMPORTED')
    expect(created.distance).toBeUndefined()
  })

  it('toWaypointRequests cuts a description past the bound', () => {
    const [request] = toWaypointRequests([
      { ...waypoint({ description: 'x'.repeat(600) }), distance: 1 },
    ])
    expect(request.description).toHaveLength(500)
  })

  it('toWaypointDto is what the read-only components take', () => {
    expect(toWaypointDto({ ...waypoint({ id: '1', description: 'd' }), distance: null })).toEqual({
      geometry: { type: 'Point', coordinates: [5.005, 45] },
      name: 'Café',
      id: '1',
      type: 'CAFE',
      description: 'd',
      distance: undefined,
      origin: 'AUTHOR',
    })
  })
})

describe('waypointsAfterReverse (WEB-350)', () => {
  it('counts a point on the track from the other end once reversed', () => {
    const route = straight()
    const total = cumulativeDistances(route.points).at(-1)!
    const w = waypoint({ lng: 5.002 })
    const d = placeWaypoints(route, [w])[0].distance!
    const [moved] = waypointsAfterReverse(route, [w], 'reverse', route)
    // Never moved, only its hint follows
    expect([moved.lng, moved.lat]).toEqual([w.lng, w.lat])
    expect(moved.hint!.total).toBeCloseTo(total, 6)
    expect(moved.hint!.distance).toBeCloseTo(total - d, 6)
    const reversed = routeOf(eastward(5, 5.01).reverse())
    expect(placeWaypoints(reversed, [moved])[0].distance!).toBeCloseTo(total - d, 3)
  })

  it('keeps a point on the way out of an out-and-back', () => {
    const route = straight()
    const w = waypoint({ lng: 5.002 })
    const d = placeWaypoints(route, [w])[0].distance!
    const [kept] = waypointsAfterReverse(route, [w], 'outAndBack', outAndBack())
    expect(kept.hint).toEqual({ distance: expect.closeTo(d, 6), total: outAndBack().dist })
    // Dated with the doubled length, it is not rescaled onto the way back
    expect(placeWaypoints(outAndBack(), [kept])[0].distance!).toBeCloseTo(d, 3)
  })

  it('leaves a point off the track and an empty list as they are', () => {
    const route = straight()
    const far = waypoint({ lat: north(80), hint: { distance: 12 } })
    expect(waypointsAfterReverse(route, [far], 'reverse', route)[0]).toBe(far)
    const empty: PlannerWaypoint[] = []
    expect(waypointsAfterReverse(route, empty, 'reverse', route)).toBe(empty)
    expect(waypointsAfterReverse(route, empty, 'outAndBack', outAndBack())).toBe(empty)
  })
})

describe('waypointsBeforeExtension (WEB-385)', () => {
  it('keeps the distance on the trace before, dated with the new length', () => {
    const route = straight()
    const w = waypoint({ lng: 5.008, hint: { distance: 8, total: 10 } })
    const d = placeWaypoints(route, [w])[0].distance!
    const [kept] = waypointsBeforeExtension(route, [w])(outAndBack())
    expect(kept).toEqual({ ...w, hint: { distance: d, total: outAndBack().dist } })
    // The defect: rescaled onto the doubled length, the point lands on the way back
    expect(placeWaypoints(outAndBack(), [w])[0].distance!).toBeGreaterThan(d + 100)
    expect(placeWaypoints(outAndBack(), [kept])[0].distance!).toBeCloseTo(d, 3)
  })

  it('gives a point without a hint the passage it is shown at', () => {
    const route = outAndBack()
    const w = waypoint()
    const d = placeWaypoints(route, [w])[0].distance!
    expect(waypointsBeforeExtension(route, [w])(route)[0].hint).toEqual({
      distance: d,
      total: route.dist,
    })
  })

  it('keeps a point of the way back on the way back', () => {
    const route = outAndBack()
    const total = cumulativeDistances(route.points).at(-1)!
    const w = waypoint({ lng: 5.002, hint: { distance: 0.8 * total, total } })
    const d = placeWaypoints(route, [w])[0].distance!
    expect(d).toBeGreaterThan(total / 2)
    const longer = routeOf([
      ...eastward(5, 5.01),
      ...eastward(5, 5.009).reverse(),
      ...eastward(5.001, 5.01),
    ])
    const [kept] = waypointsBeforeExtension(route, [w])(longer)
    expect(placeWaypoints(longer, [kept])[0].distance!).toBeCloseTo(d, 3)
  })

  it('leaves a point off the track as it is, beside one that is on it', () => {
    const far = waypoint({ lat: north(80), hint: { distance: 12, total: 20 } })
    const list = waypointsBeforeExtension(straight(), [far, waypoint()])(outAndBack())
    expect(list[0]).toBe(far)
    expect(list[1].hint!.total).toBe(outAndBack().dist)
  })

  it('returns the same list when no point is on the track', () => {
    const route = straight()
    const far = [waypoint({ lat: north(80) })]
    expect(waypointsBeforeExtension(route, far)(route)).toBe(far)
    const empty: PlannerWaypoint[] = []
    expect(waypointsBeforeExtension(route, empty)(route)).toBe(empty)
    const single = straight()
    single.points.length = 1
    const list = [waypoint({ hint: { distance: 3, total: 10 } })]
    expect(waypointsBeforeExtension(single, list)(single)).toBe(list)
  })

  // WEB-401, in units of 0.001 degree of longitude: the point stands at 8; once a detour is taken
  // out both ways it passes at 3 (way out) and 7 (way back) of what is left
  const out = eastward(5, 5.005)
  const andBack = [...out, ...eastward(5, 5.004).reverse()]
  it.each([
    {
      name: 'a route extended by 1',
      before: [...eastward(5, 5.01), ...eastward(5, 5.009).reverse()],
      extended: 21,
      left: [...andBack, ...eastward(5.001, 5.001)],
    },
    { name: 'a one-way trace doubled', before: eastward(5, 5.01), extended: 20, left: andBack },
  ])('stays on the way out when a detour is removed: $name', ({ before, extended, left }) => {
    const unit = straight().dist / 10
    const trace = routeOf(before)
    const point = waypoint({ lng: 5.008 })
    const [kept] = waypointsBeforeExtension(trace, [point])({ ...trace, dist: extended * unit })
    const [placed] = placeWaypoints(routeOf(left), [{ ...kept, lng: 5.003 }])
    expect(placed.distance!).toBeCloseTo(3 * unit, 0)
  })
})

describe('waypointsAfterChange (WEB-401)', () => {
  const unit = straight().dist / 10
  const there = eastward(5, 5.01)
  const back = eastward(5, 5.009).reverse()
  /** Out to 5.01 and back; a spur goes north and comes back, about 2.8 units by default. */
  const spur = (lng: number, lat: number) => [
    [lng, lat, 100],
    [lng, 45, 100],
  ]
  const spurred = (coords: number[][], i: number, lat = 45.001) => [
    ...coords.slice(0, i + 1),
    ...spur(coords[i][0], lat),
    ...coords.slice(i + 1),
  ]
  const plain = [...there, ...back]
  const at = (units: number) =>
    waypoint({ lng: 5.008, hint: { distance: units * unit, total: 20 * unit } })
  const shownAt = (coords: number[][], list: PlannerWaypoint[]) =>
    placeWaypoints(routeOf(coords), list)[0].distance!

  it('keeps the distance of a point before the change', () => {
    // Long enough for the old hint, rescaled, to fall on the way back
    const longer = spurred(plain, 17, 45.003)
    const list = waypointsAfterChange(routeOf(plain), routeOf(longer), [at(8)])
    expect(list[0].hint!.total).toBeCloseTo(routeOf(longer).dist, 6)
    expect(shownAt(longer, list)).toBeCloseTo(8 * unit, 0)
  })

  it('counts a point after the change from the end, when a detour is added or removed', () => {
    const longer = spurred(plain, 3)
    const added = routeOf(longer).dist - routeOf(plain).dist
    const list = waypointsAfterChange(routeOf(plain), routeOf(longer), [at(12)])
    expect(shownAt(longer, list)).toBeCloseTo(12 * unit + added, 0)
    const removed = waypointsAfterChange(routeOf(longer), routeOf(plain), list)
    expect(shownAt(plain, removed)).toBeCloseTo(12 * unit, 0)
  })

  it('keeps a point of the way out on it when a detour before it is removed', () => {
    const longer = spurred(spurred(plain, 17), 3)
    const hinted = waypointsAfterChange(routeOf(plain), routeOf(longer), [at(8)])
    expect(shownAt(longer, hinted)).toBeGreaterThan(10 * unit)
    const left = waypointsAfterChange(routeOf(longer), routeOf(plain), hinted)
    expect(shownAt(plain, left)).toBeCloseTo(8 * unit, 0)
  })

  // The same road before and after, cut in other vertices: the ends only, once recalculated
  const bare = [there[0], there[there.length - 1], there[0]]

  it('compares the lines, not the vertices', () => {
    // About 8.5 units: enough for a rescaled hint to fall on the other passage
    const longer = spurred(plain, 3, 45.003)
    const added = routeOf(longer).dist - routeOf(plain).dist
    const removed = waypointsAfterChange(routeOf(longer), routeOf(bare), [
      waypoint({
        lng: 5.008,
        hint: { distance: 8 * unit + added, total: routeOf(longer).dist },
      }),
    ])
    expect(shownAt(bare, removed)).toBeCloseTo(8 * unit, 0)

    const inserted = waypointsAfterChange(routeOf(bare), routeOf(longer), [at(12)])
    expect(shownAt(longer, inserted)).toBeCloseTo(12 * unit + added, 0)
  })

  it('gives the distance on the new trace when the shared part is no longer as long', () => {
    // The way back wiggles by 4 m every 8 m: the same road as the straight line, 12 % longer
    const wavy = Array.from({ length: 101 }, (_, i) => [
      5.01 - i * 0.0001,
      north(i % 2 ? 4 : 0),
      100,
    ])
    const after = [bare[0], ...spur(5.003, 45.003), bare[1], bare[2]]
    const added = routeOf(after).dist - routeOf(bare).dist
    const list = waypointsAfterChange(routeOf([...there, ...wavy]), routeOf(after), [at(12)])
    expect(list[0].hint!.distance).toBeCloseTo(12 * unit + added, -1)
  })

  it('returns the same list when only the vertices changed', () => {
    const list = [at(8)]
    expect(waypointsAfterChange(routeOf(plain), routeOf(bare), list)).toBe(list)
    expect(waypointsAfterChange(routeOf(bare), routeOf(plain), list)).toBe(list)
  })

  it('returns the same list when nothing has to change', () => {
    const route = straight()
    const empty: PlannerWaypoint[] = []
    expect(waypointsAfterChange(route, outAndBack(), empty)).toBe(empty)
    const far = [waypoint({ lat: north(80), hint: { distance: 12, total: 20 } })]
    expect(waypointsAfterChange(route, outAndBack(), far)).toBe(far)
    // One passage only: the hint it has still says the same
    const single = [waypoint({ lng: 5.002, hint: { distance: 2 * unit, total: 10 * unit } })]
    expect(waypointsAfterChange(route, routeOf(eastward(5, 5.012)), single)).toBe(single)
    // Nor when the new trace no longer goes there
    expect(waypointsAfterChange(route, computeRoute([]), single)).toBe(single)
  })
})

describe('waypointsBeforeAppend (WEB-402)', () => {
  it('places a point of the file after the trace that was there', () => {
    const file = straight()
    const w = waypoint({ lng: 5.002 })
    const d = placeWaypoints(file, [w])[0].distance!
    // The way out, then the file: the same road the other way
    const joined = outAndBack()
    const [moved] = waypointsBeforeAppend(routeOf(eastward(5, 5.01).reverse()), [w])(joined)
    expect(moved.hint!.total).toBe(joined.dist)
    expect(placeWaypoints(joined, [moved])[0].distance!).toBeCloseTo(joined.dist - d, 3)
  })

  it('adds nothing on an empty route and leaves a point off the track as it is', () => {
    const file = straight()
    const far = waypoint({ lat: north(80) })
    const [on, off] = waypointsBeforeAppend(file, [waypoint(), far])(file)
    expect(on.hint!.distance).toBeCloseTo(placeWaypoints(file, [waypoint()])[0].distance!, 6)
    expect(off).toBe(far)
  })
})

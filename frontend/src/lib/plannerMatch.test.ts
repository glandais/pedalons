import { describe, expect, it, vi } from 'vitest'
import { ErrorCode } from '@/api/dto'
import type { RouteMatchResponse, RouteMatchTrack } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'
import {
  computeRoute,
  createPoint,
  cumulativeClimb,
  edgeMode,
  isHop,
  sourceOf,
  routedLegs,
  type PlannerSource,
  type Route,
  type RoutePoint,
} from '@/lib/planner'
import {
  MATCH_MAX_LINES,
  matchRuns,
  planMatch,
  reverseOnNetwork,
  type MatchAsk,
} from '@/lib/plannerMatch'
import { MAX_PLANNER_SOURCES, serializePlannerState } from '@/lib/plannerState'
import { RouterProfile } from '@/api/dto'
import { decode2, encode1, encode2 } from '@/lib/polyline'

// Points every 0.01 degree of longitude (~786 m at latitude 45), each a control point, so that the
// simplification keeps them all; `edges` says how each is reached: 'd' a straight line, 'r' a routed
// leg (it carries a climb), 'i' a stretch of an imported file (the source 9, never a proposal).
type Edge = 'd' | 'r' | 'i'
const LAT = 45
const lng = (k: number) => 5 + k * 0.01

function trace(edges: Edge[]): Route {
  const points: RoutePoint[] = Array.from({ length: edges.length + 1 }, (_, k) => {
    const p = createPoint(lng(k), LAT, 100 + k)
    p.manual = true
    return p
  })
  edges.forEach((edge, i) => {
    const p = points[i + 1]
    if (edge === 'd') p.direct = true
    if (edge === 'r') p.legAscend = 3
    if (edge === 'i') {
      for (const [q, idx] of [
        [points[i], i],
        [p, i + 1],
      ] as const) {
        q.imported = true
        q.sourceId = 9
        q.sourceIdx = idx
        q.importAscend = 0
      }
    }
  })
  return computeRoute(points)
}

const coords = (route: Route) => route.points.map((p) => [p.lng, p.lat])

/** Answers every line with itself shifted north by `shift` degrees, flags as given, and counts calls. */
function fakeAsk(options: { shift?: number; flags?: RouteMatchTrack['flags'] } = {}) {
  const { shift = 0.00002, flags = [] } = options
  const calls: string[][] = []
  const ask: MatchAsk = vi.fn(async (lines: string[]) => {
    calls.push(lines)
    const tracks: RouteMatchTrack[] = lines.map((line, j) => ({
      track: {
        line: encode2(decode2(line).map(([x, y]) => [x, y + shift])),
        dist: 1000,
        ascend: 5,
      },
      flags: j === 0 ? flags : [],
    }))
    return { tracks, elevationFallback: false } satisfies RouteMatchResponse
  })
  return { ask, calls }
}

const SIGNAL = () => new AbortController().signal

describe('matchRuns and planMatch (WEB-350)', () => {
  it('cuts the reversed trace at every straight line', () => {
    const route = trace(['i', 'i', 'd', 'd', 'i', 'i'])
    const runs = matchRuns(
      route.points
        .slice()
        .reverse()
        .map((p, k, all) => ({ ...p, direct: k > 0 && route.points[all.length - k].direct }))
    )
    // Reversed: the straight edges are the second and third from the start
    expect(runs.map((r) => [r.from, r.to])).toEqual([
      [0, 2],
      [4, 6],
    ])
    expect(runs[0].length).toBeGreaterThan(1500)
  })

  it('keeps a run under 30 m as geometry, and sends the longest eight at most', () => {
    // Nine runs of one edge, separated by straight lines of one edge each
    const edges: Edge[] = []
    for (let i = 0; i < 9; i++) edges.push('i', 'd')
    edges.pop()
    const route = trace(edges)
    const reversed = route.points.map((p, k) => ({ ...p, direct: k > 0 && route.points[k].direct }))
    const plan = planMatch(reversed, MAX_PLANNER_SOURCES)
    // Nine runs: the geometry source takes a place, so seven are sent
    expect(plan.matched).toHaveLength(MAX_PLANNER_SOURCES - 1)
    expect(plan.kept).toHaveLength(2)
    expect(plan.matched.every((r, i, all) => i === 0 || all[i - 1].from < r.from)).toBe(true)

    // A run of 8 m, then a straight line: not worth a request
    const near: RoutePoint[] = [
      createPoint(5, LAT),
      createPoint(5 + 0.0001, LAT),
      createPoint(5.01, LAT),
    ]
    near[2].direct = true
    const short = planMatch(near, 8)
    expect(short.matched).toEqual([])
    expect(short.kept).toHaveLength(1)
    expect(MATCH_MAX_LINES).toBe(8)
  })

  it('keeps every run as geometry when the state has no place left', () => {
    const route = trace(['i', 'i'])
    expect(planMatch(route.points, 0).matched).toEqual([])
    // One place left, and a run to keep: nothing is sent
    const two = trace(['i', 'd', 'i'])
    const plan = planMatch(
      two.points.map((p) => ({ ...p })),
      1
    )
    expect(plan.matched.length).toBeLessThanOrEqual(1)
  })
})

describe('reverseOnNetwork (WEB-350)', () => {
  it('re-fits the whole trace in one request, as one imported source', async () => {
    const route = trace(['r', 'r', 'r'])
    const { ask, calls } = fakeAsk()
    const result = await reverseOnNetwork('reverse', route, [], 3, ask, SIGNAL())
    expect(calls).toHaveLength(1)
    expect(calls[0]).toHaveLength(1)
    // Sent in the new direction, the points of the editor
    expect(decode2(calls[0][0]).map((c) => c[0])).toEqual(
      [...route.points].reverse().map((p) => p.lng)
    )
    expect(result.sources).toHaveLength(1)
    expect(result.outcome).toMatchObject({ fitted: 1, kept: 0, flags: [] })
    const { points } = result.route
    expect(points.every((p) => p.imported && p.sourceId === 3)).toBe(true)
    expect(points.slice(1).every((_, k) => edgeMode(points, k + 1) === 'IMPORTED')).toBe(true)
    expect(points[0].manual && points.at(-1)!.manual).toBe(true)
    // Calculated legs were reversed: the source still counts in the planner quota
    expect(result.sources[0].generated).toBe(true)
  })

  it('keeps the control point where it was within a few metres, takes the road farther', async () => {
    const route = trace(['i', 'i'])
    // 2 m north: the control points stay
    const near = await reverseOnNetwork('reverse', route, [], 0, fakeAsk().ask, SIGNAL())
    expect(coords(near.route)[0]).toEqual([lng(2), LAT])
    expect(coords(near.route).at(-1)).toEqual([lng(0), LAT])
    expect(near.route.points).toHaveLength(3)
    // The middle one is a control point the track passes by: it is on the track
    expect(coords(near.route)[1][1]).toBeCloseTo(LAT + 0.00002, 6)
    expect(near.sources[0].coords[0].slice(0, 2)).toEqual([lng(2), LAT])
    // 22 m north: the ends snap to the road
    const far = await reverseOnNetwork(
      'reverse',
      route,
      [],
      0,
      fakeAsk({ shift: 0.0002 }).ask,
      SIGNAL()
    )
    expect(far.route.points[0].lat).toBeCloseTo(LAT + 0.0002, 5)
    expect(far.route.points.at(-1)!.lat).toBeCloseTo(LAT + 0.0002, 5)
    // No micro edge: still the same number of points at the ends
    expect(far.route.points.length).toBeLessThanOrEqual(route.points.length)
  })

  it('sends only the runs between straight lines, which stay straight', async () => {
    // A, B straight to C, then C to D routed: reversed, D-C is a run, C-B a straight line, B-A a run
    const route = trace(['r', 'd', 'r'])
    const { ask, calls } = fakeAsk()
    const result = await reverseOnNetwork('reverse', route, [], 0, ask, SIGNAL())
    expect(calls[0]).toHaveLength(2)
    const { points } = result.route
    expect(points.filter((p) => p.direct)).toHaveLength(1)
    const direct = points.find((p) => p.direct)!
    expect(edgeMode(points, direct.idx)).toBe('DIRECT')
    // The straight line joins the end of the first fitted track to the start of the second
    expect(points[direct.idx - 1]).toMatchObject({ imported: true, sourceId: 0, manual: true })
    expect(direct).toMatchObject({ imported: true, sourceId: 1, manual: true })
    expect(result.sources).toHaveLength(2)
    expect(result.outcome).toMatchObject({ fitted: 2, kept: 0 })
    expect(routedLegs(result.route)).toHaveLength(0)
  })

  it('keeps a straight line between two points as plain points, no source for them', async () => {
    const route = trace(['i', 'd', 'd', 'i'])
    const result = await reverseOnNetwork('reverse', route, [], 5, fakeAsk().ask, SIGNAL())
    const middle = result.route.points.filter((p) => !p.imported)
    expect(middle).toHaveLength(1)
    expect(middle[0]).toMatchObject({ direct: true, manual: true })
    expect(middle[0].sourceId).toBeUndefined()
    expect(result.sources).toHaveLength(2)
    expect(result.route.points.at(-1)!.sourceId).toBe(6)
  })

  it('keeps a run too short to be sent as geometry, in a source of its own placed first', async () => {
    // Long run, straight line, a 8 m run, straight line, long run
    const at = [5.0, 5.01, 5.02, 5.0201, 5.03, 5.04]
    const points = at.map((x) => {
      const p = createPoint(x, LAT, 100)
      p.manual = true
      return p
    })
    points[2].direct = true
    points[4].direct = true
    const route = computeRoute(points)
    const { ask, calls } = fakeAsk()
    const result = await reverseOnNetwork('reverse', route, [], 2, ask, SIGNAL())
    expect(calls[0]).toHaveLength(2)
    expect(result.outcome).toMatchObject({ fitted: 2, kept: 1 })
    // The geometry source is first (the whole reversed trace), then the fitted ones
    expect(result.sources).toHaveLength(3)
    expect(result.sources[0].coords).toHaveLength(6)
    const pts = result.route.points
    expect(pts.map((p) => p.sourceId)).toEqual([3, 3, 2, 2, 4, 4])
    expect(pts.map((p) => p.direct)).toEqual([false, false, true, false, true, false])
    expect(pts.map((p) => edgeMode(pts, p.idx || 1)).slice(1)).toEqual([
      'IMPORTED',
      'DIRECT',
      'IMPORTED',
      'DIRECT',
      'IMPORTED',
    ])
    // The kept run still reads at its place of the reversed geometry
    expect(pts[2].sourceIdx).toBe(2)
    expect(pts[3].sourceIdx).toBe(3)
    // What is saved holds the three sources, the straight lines among the pieces
    const filler: PlannerSource = {
      coords: [
        [0, 0],
        [1, 1],
      ],
      cumul: [0, 0],
      ascendScale: 1,
    }
    const state = serializePlannerState(
      result.route,
      [filler, filler, ...result.sources],
      RouterProfile.BIKE
    )
    expect(state?.sources).toHaveLength(3)
    expect(state?.pieces.filter((piece) => piece.mode === 'DIRECT')).toHaveLength(2)
  })

  it('carries the control points of a run onto the new track when near, drops them otherwise', async () => {
    // One long edge cut by a control point 100 m off its line: it has no place on a straight track
    const a = createPoint(5, LAT, 100)
    const mid = createPoint(5.005, LAT + 0.0003, 100)
    const z = createPoint(5.01, LAT, 100)
    ;[a, mid, z].forEach((p) => (p.manual = true))
    const route = computeRoute([a, mid, z])
    const track = (line: number[][]) => ({
      tracks: [{ track: { line: encode2(line), dist: 800, ascend: 0 }, flags: [] }],
      elevationFallback: false,
    })
    const dense = Array.from({ length: 21 }, (_, i) => [
      5.01 - i * 0.0005,
      LAT + 0.0003 * (i === 10 ? 1 : 0),
    ])
    // The engine passes through the control point: it stays one, on the nearest point
    const through = await reverseOnNetwork(
      'reverse',
      route,
      [],
      0,
      vi.fn(async () => track(dense)),
      SIGNAL()
    )
    expect(through.route.points.filter((p) => p.manual).length).toBe(3)
    // The engine takes a road 400 m away: the control point is dropped
    const away = dense.map(([x, y], i) => (i === 10 ? [x, y - 0.004] : [x, y]))
    const elsewhere = await reverseOnNetwork(
      'reverse',
      route,
      [],
      0,
      vi.fn(async () => track(away)),
      SIGNAL()
    )
    expect(elsewhere.route.points.filter((p) => p.manual).length).toBe(2)
  })

  it('collects the flags with their own geometry', async () => {
    const route = trace(['r', 'r'])
    const flags = [
      {
        kind: 'ON_FOOT' as const,
        line: encode2([
          [5.0, 45.0],
          [5.001, 45.0],
        ]),
        lengthM: 80,
        addedM: 900,
      },
      {
        kind: 'DETOUR' as const,
        line: encode2([
          [5.01, 45.0],
          [5.011, 45.0],
        ]),
        lengthM: 300,
      },
    ]
    const result = await reverseOnNetwork('reverse', route, [], 0, fakeAsk({ flags }).ask, SIGNAL())
    expect(result.outcome.flags).toHaveLength(2)
    expect(result.outcome.flags[0]).toMatchObject({ kind: 'ON_FOOT', lengthM: 80, addedM: 900 })
    expect(result.outcome.flags[0].line[0][0]).toBeCloseTo(5.0, 6)
    expect(result.outcome.flags[1].addedM).toBeUndefined()
  })
})

describe('reverseOnNetwork: out and back (WEB-350)', () => {
  it('asks only for the way back and leaves the way out untouched', async () => {
    const route = trace(['r', 'r'])
    const before = route.points.map((p) => ({ ...p }))
    const { ask, calls } = fakeAsk()
    const result = await reverseOnNetwork('outAndBack', route, [], 0, ask, SIGNAL())
    expect(calls).toHaveLength(1)
    // The line sent is the way back, from the end to the start
    expect(decode2(calls[0][0])[0][0]).toBeCloseTo(lng(2), 6)
    const out = result.route.points.slice(0, route.points.length)
    expect(out.map((p) => ({ ...p, idx: 0 }))).toEqual(
      before.map((p, i) =>
        i === before.length - 1 ? expect.objectContaining({ lng: p.lng }) : { ...p, idx: 0 }
      )
    )
    expect(coords(result.route).slice(0, 3)).toEqual(coords(route))
    // The turning point is the end of the way out, where it was
    expect(result.route.points[2]).toMatchObject({ lng: lng(2), lat: LAT, manual: true })
    expect(result.route.points.at(-1)).toMatchObject({ lng: lng(0), lat: LAT })
    expect(result.sources).toHaveLength(1)
    expect(result.outcome.fitted).toBe(1)
    // The way out's own legs are still routed legs
    expect(routedLegs(result.route)).toHaveLength(2)
  })

  it('never moves the turning point, whatever the engine snapped it to', async () => {
    const route = trace(['i', 'i'])
    const result = await reverseOnNetwork(
      'outAndBack',
      route,
      [],
      0,
      fakeAsk({ shift: 0.0002 }).ask,
      SIGNAL()
    )
    expect(result.route.points[2]).toMatchObject({ lng: lng(2), lat: LAT })
    // The way out, the turn, its coincident hop point (WEB-350), then the way back
    expect(result.route.points).toHaveLength(6)
  })

  it('joins a way out that comes from a source by a hop of no length', async () => {
    const route = trace(['i', 'i'])
    const result = await reverseOnNetwork('outAndBack', route, [], 1, fakeAsk().ask, SIGNAL())
    const turn = result.route.points[2]
    expect(turn.sourceId).toBe(9)
    const hop = result.route.points[3]
    expect(hop).toMatchObject({ lng: turn.lng, lat: turn.lat, legAscend: 0, manual: false })
    expect(edgeMode(result.route.points, 3)).toBe('ROUTED')
    expect(isHop(result.route.points, 3)).toBe(true)
    // The way back starts at the hop, a stretch of the new source
    expect(edgeMode(result.route.points, 4)).toBe('IMPORTED')
    expect(result.route.points[3].sourceId).toBe(1)
  })
})

// An imported file of seven points, a hill in the middle, straight along a parallel: what a track
// opened without a planner state is (WEB-350). 100 m up on the way out, 100 m up on the way back.
describe('out and back of an imported way out (WEB-350)', () => {
  const ELE = [0, 0, 20, 100, 60, 10, 0]
  const fileCoords = ELE.map((e, k) => [lng(k), LAT, e])
  const file = (): { route: Route; sources: PlannerSource[] } => {
    const source = sourceOf(fileCoords)
    const points = fileCoords.map((c, i) => {
      const p = createPoint(c[0], c[1], c[2], true)
      p.sourceId = 0
      p.sourceIdx = i
      p.importAscend = source.cumul[i]
      p.manual = true // the hill's vertices stay: a simplified file is the same case, fitted
      return p
    })
    return { route: computeRoute(points), sources: [source] }
  }
  // The engine answers the line with the file's own track again, climb included
  const engineAsk: MatchAsk = async () => {
    const back = fileCoords.slice().reverse()
    const cumul = cumulativeClimb(back)
    return {
      tracks: [
        {
          track: {
            line: encode2(back.map((c) => [c[0], c[1]])),
            ele: encode1(back.map((c) => c[2])),
            climb: encode1(cumul),
            dist: 4700,
            ascend: cumul.at(-1)!,
          },
          flags: [],
        },
      ],
      elevationFallback: false,
    }
  }
  /** Mirrors `PlannerState#drawn()`: a routed piece that is not a hop, or a proposal's stretch. */
  const drawnBy = (state: NonNullable<ReturnType<typeof serializePlannerState>>) =>
    state.pieces.some((piece, k) => {
      if (piece.mode === 'IMPORTED') return state.sources[piece.source!].generated === true
      const [a, b] = [state.junctions[k], state.junctions[k + 1]]
      const hop =
        piece.mode === 'ROUTED' &&
        !piece.line &&
        !(piece.ascend! > 0) &&
        Math.abs(a.lng - b.lng) <= 1e-6 &&
        Math.abs(a.lat - b.lat) <= 1e-6
      return !hop
    })

  it.each([
    ['fitted by the engine', engineAsk],
    ['reversed by the geometry', undefined],
  ])('counts the climb of the way back, %s', async (_, ask) => {
    const { route, sources } = file()
    expect(route.ascend).toBeCloseTo(100, 0)
    const result = await reverseOnNetwork('outAndBack', route, sources, 1, ask, SIGNAL())
    expect(result.route.ascend).toBeCloseTo(200, 0)
    const state = serializePlannerState(
      result.route,
      [...sources, ...result.sources],
      RouterProfile.BIKE
    )!
    // The way out, the hop of the turning point, the way back from the start of the new source
    const modes = state.pieces.map((piece) => piece.mode)
    const hop = modes.indexOf('ROUTED')
    expect(modes.filter((m) => m === 'ROUTED')).toHaveLength(1)
    expect(modes.slice(0, hop).every((m) => m === 'IMPORTED')).toBe(true)
    expect(modes.slice(hop + 1).every((m) => m === 'IMPORTED')).toBe(true)
    expect(state.pieces[hop]).toMatchObject({ line: '' })
    // The way back is cut from the very start of its source
    expect(state.pieces[hop + 1].from).toBe(0)
    expect(state.junctions[hop + 1].idx).toBe(0)
    // An out-and-back of a file alone is no drawing: it takes nothing from the planner quota
    expect(drawnBy(state)).toBe(false)
  })

  it('keeps the way out untouched and the way back from the same place', async () => {
    const { route, sources } = file()
    const result = await reverseOnNetwork('outAndBack', route, sources, 1, engineAsk, SIGNAL())
    const n = route.points.length
    expect(coords(result.route).slice(0, n)).toEqual(coords(route))
    const turn = result.route.points[n - 1]
    const hop = result.route.points[n]
    expect([hop.lng, hop.lat]).toEqual([turn.lng, turn.lat])
  })

  it('is drawn once the way out holds a routed leg', async () => {
    const { route, sources } = file()
    route.points[3].legAscend = 3
    route.points[3].imported = false
    const result = await reverseOnNetwork('outAndBack', route, sources, 1, engineAsk, SIGNAL())
    const state = serializePlannerState(
      result.route,
      [...sources, ...result.sources],
      RouterProfile.BIKE
    )!
    expect(drawnBy(state)).toBe(true)
  })
})

describe('reverseOnNetwork: fallbacks and refusals (WEB-350)', () => {
  const route = () => trace(['r', 'r'])

  it('is the geometry-only reversal when the engine is not offered', async () => {
    const result = await reverseOnNetwork('reverse', route(), [], 0, undefined, SIGNAL())
    expect(result.outcome).toEqual({ flags: [], fitted: 0, kept: 1 })
    expect(result.sources).toHaveLength(1)
    expect(result.sources[0].coords).toHaveLength(3)
    expect(result.route.points.every((p) => p.sourceId === 0)).toBe(true)
  })

  it.each([
    [ErrorCode.ROUTING_UNAVAILABLE, 503],
    [ErrorCode.ROUTING_NO_ROUTE, 400],
    [ErrorCode.ROUTING_SEGMENT_TOO_LONG, 400],
    [ErrorCode.ROUTE_PLANNER_DISABLED, 400],
    [ErrorCode.UNKNOWN, 500],
  ])('falls back on the geometry on %s', async (code, status) => {
    const ask: MatchAsk = vi.fn().mockRejectedValue(new ApiClientError(status, { code }))
    const result = await reverseOnNetwork('reverse', route(), [], 0, ask, SIGNAL())
    expect(ask).toHaveBeenCalledOnce()
    expect(result.outcome.fitted).toBe(0)
    expect(result.route.points).toHaveLength(3)
  })

  it('falls back on a network error, a short answer and a line fitted elsewhere', async () => {
    const networkError: MatchAsk = vi.fn().mockRejectedValue(new Error('network'))
    expect(
      (await reverseOnNetwork('reverse', route(), [], 0, networkError, SIGNAL())).outcome.fitted
    ).toBe(0)
    const none: MatchAsk = vi.fn().mockResolvedValue({ tracks: [], elevationFallback: false })
    expect((await reverseOnNetwork('reverse', route(), [], 0, none, SIGNAL())).outcome.fitted).toBe(
      0
    )
    const away = fakeAsk({ shift: 0.01 }).ask
    expect((await reverseOnNetwork('reverse', route(), [], 0, away, SIGNAL())).outcome.fitted).toBe(
      0
    )
    const garbled: MatchAsk = vi.fn().mockResolvedValue({
      tracks: [{ track: { line: '!', dist: 1, ascend: 0 }, flags: [] }],
      elevationFallback: false,
    })
    expect(
      (await reverseOnNetwork('reverse', route(), [], 0, garbled, SIGNAL())).outcome.fitted
    ).toBe(0)
  })

  it.each([ErrorCode.PLANNER_QUOTA_REACHED, ErrorCode.ROUTING_DAILY_LIMIT_REACHED])(
    'lets %s through: no geometry, the route is left as it was',
    async (code) => {
      const r = route()
      const before = coords(r)
      const ask: MatchAsk = vi.fn().mockRejectedValue(new ApiClientError(403, { code }))
      await expect(reverseOnNetwork('reverse', r, [], 0, ask, SIGNAL())).rejects.toBeInstanceOf(
        ApiClientError
      )
      expect(coords(r)).toEqual(before)
    }
  )

  it('is cancelled, not answered by the geometry', async () => {
    const controller = new AbortController()
    const ask: MatchAsk = vi.fn(async () => {
      controller.abort()
      throw new Error('aborted')
    })
    await expect(
      reverseOnNetwork('reverse', route(), [], 0, ask, controller.signal)
    ).rejects.toThrow()
    const done = new AbortController()
    const answered: MatchAsk = vi.fn(async (lines: string[]) => {
      done.abort()
      return fakeAsk().ask(lines, done.signal)
    })
    await expect(
      reverseOnNetwork('reverse', route(), [], 0, answered, done.signal)
    ).rejects.toThrow()
  })

  it('asks nothing when no run is worth a request', async () => {
    const a = createPoint(5, LAT, 100)
    const b = createPoint(5.0001, LAT, 100)
    const route = computeRoute([a, b])
    const ask = fakeAsk().ask
    const result = await reverseOnNetwork('reverse', route, [], 0, ask, SIGNAL())
    expect(ask).not.toHaveBeenCalled()
    expect(result.outcome.fitted).toBe(0)
  })
})

describe('generated sources: the planner quota (WEB-350, RG-20)', () => {
  const imported = (generated?: true): { route: Route; sources: PlannerSource[] } => {
    const coordsOf = [0, 1, 2].map((k) => [lng(k), LAT, 100])
    const source: PlannerSource = {
      coords: coordsOf,
      cumul: [0, 0, 0],
      ascendScale: 1,
      ...(generated && { generated }),
    }
    const points = coordsOf.map((c, i) => {
      const p = createPoint(c[0], c[1], c[2], true)
      p.sourceId = 0
      p.sourceIdx = i
      p.importAscend = 0
      p.manual = true
      return p
    })
    return { route: computeRoute(points), sources: [source] }
  }

  it('does not mark a trace made only of imported files', async () => {
    const { route, sources } = imported()
    const fitted = await reverseOnNetwork('reverse', route, sources, 1, fakeAsk().ask, SIGNAL())
    expect(fitted.sources[0].generated).toBeUndefined()
    const geometric = await reverseOnNetwork('reverse', route, sources, 1, undefined, SIGNAL())
    expect(geometric.sources[0].generated).toBeUndefined()
  })

  it('marks a trace that holds a calculated leg, fitted or not', async () => {
    const route = trace(['i', 'r'])
    const fitted = await reverseOnNetwork('reverse', route, [], 0, fakeAsk().ask, SIGNAL())
    expect(fitted.sources[0].generated).toBe(true)
    const geometric = await reverseOnNetwork('reverse', route, [], 0, undefined, SIGNAL())
    expect(geometric.sources[0].generated).toBe(true)
  })

  it('keeps a source that is already a proposal marked, and the saved state says so', async () => {
    const { route, sources } = imported(true)
    const fitted = await reverseOnNetwork('reverse', route, sources, 1, fakeAsk().ask, SIGNAL())
    expect(fitted.sources[0].generated).toBe(true)
    const state = serializePlannerState(
      fitted.route,
      [...sources, ...fitted.sources],
      RouterProfile.BIKE
    )
    expect(state?.sources.some((s) => s.generated)).toBe(true)
  })

  it('marks only the stretches that hold a calculated leg, with their geometry source', async () => {
    // Reversed: a plain imported run, a straight line, a short run holding a routed leg
    const route = trace(['r', 'd', 'i'])
    const fitted = await reverseOnNetwork('reverse', route, [], 0, fakeAsk().ask, SIGNAL())
    const generated = fitted.sources.map((s) => s.generated === true)
    // Two fitted: the first (reversed) holds no routed leg, the second does
    expect(generated).toEqual([false, true])
  })
})

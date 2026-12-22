import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ELEVATION_DEBOUNCE_MS, useRoutePlanner } from './useRoutePlanner'
import { ApiClientError } from '@/lib/apiError'
import { ErrorCode } from '@/api/dto'
import { DIRECT_WARNING_METERS, edgeSurface, routeFromSources, sourceOf } from '@/lib/planner'
import { serializePlannerState } from '@/lib/plannerState'
import { RouterProfile } from '@/api/dto'
import { decode2, encode1, encode2 } from '@/lib/polyline'

const routeMock = vi.hoisted(() => vi.fn())
const lineElevationMock = vi.hoisted(() => vi.fn())
const routerMatchMock = vi.hoisted(() => vi.fn())
vi.mock('@/api/endpoints/router/router', () => ({
  route: routeMock,
  lineElevation: lineElevationMock,
  routerMatch: routerMatchMock,
}))
const offersMock = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/useRouterEngineOffers', () => ({ useRouterEngineOffers: offersMock }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

function apiError(code: ErrorCode, status: number) {
  return new ApiClientError(status, { code })
}

const A = { lng: 5, lat: 45 }
const B = { lng: 5.01, lat: 45 }
const C = { lng: 5.02, lat: 45 }

/** A router answer that stays pending until released, and rejects when its signal aborts. */
function pendingRouter() {
  routeMock.mockImplementation(
    (_body: unknown, _opts: unknown, signal?: AbortSignal) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new Error('aborted')))
      })
  )
}

describe('useRoutePlanner undo while a calculation runs', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('only abandons the calculation and keeps the history', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))

    pendingRouter()
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    // a gesture arriving meanwhile is dropped (lock)
    act(() => result.current.addControlPoint(A, false))
    expect(routeMock).toHaveBeenCalledTimes(1)

    act(() => result.current.undo())
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.controlPoints).toHaveLength(2)
    expect(result.current.error).toBeNull()
  })
})

describe('useRoutePlanner router errors and team', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  async function drawTwoPoints(teamSlug?: string) {
    const hook = renderHook(() => useRoutePlanner({ teamSlug }))
    act(() => hook.result.current.addControlPoint(A, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    return hook
  }

  it('sends the team slug with the routed call', async () => {
    routeMock.mockResolvedValue({ route: { coordinates: [[B.lng, B.lat]] } })
    const { result } = await drawTwoPoints('club')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(routeMock.mock.calls[0][0]).toMatchObject({ teamSlug: 'club' })
  })

  it('sends no team slug from the GPX tools', async () => {
    routeMock.mockResolvedValue({ route: { coordinates: [[B.lng, B.lat]] } })
    const { result } = await drawTwoPoints()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(routeMock.mock.calls[0][0].teamSlug).toBeUndefined()
  })

  it.each([
    [ErrorCode.ROUTING_QUOTA_EXCEEDED, 503, 'planner.error.quota'],
    [ErrorCode.ROUTING_SEGMENT_TOO_LONG, 400, 'planner.error.segmentTooLong'],
    [ErrorCode.ROUTING_UNAVAILABLE, 503, 'planner.error.unavailable'],
    [ErrorCode.ROUTE_PLANNER_DISABLED, 400, 'planner.error.disabledSite'],
    [ErrorCode.FORBIDDEN, 403, 'planner.error.forbidden'],
    [ErrorCode.UNKNOWN, 500, 'planner.error.routing'],
  ])('maps %s to its own message and adds no point', async (code, status, key) => {
    routeMock.mockRejectedValue(apiError(code, status))
    const { result } = await drawTwoPoints()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.error).toBe(key))
    expect(result.current.controlPoints).toHaveLength(1)
  })

  it('hands a refusal at a spent quota to the view, for its dialog', async () => {
    const details = {
      type: 'PLANNER_QUOTA_REACHED',
      scope: 'TEAM',
      limit: 20,
      current: 20,
      resetsOn: '2026-12-01',
      teamName: 'Club',
    } as const
    routeMock.mockRejectedValue(
      new ApiClientError(403, { code: ErrorCode.PLANNER_QUOTA_REACHED, errorDetails: details })
    )
    const { result } = await drawTwoPoints('club')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.quotaRefusal).toEqual(details))
    expect(result.current.error).toBe('planner.error.quotaReached')
    expect(result.current.controlPoints).toHaveLength(1)
    act(() => result.current.dismissQuotaRefusal())
    expect(result.current.quotaRefusal).toBeNull()
  })

  it('a refusal of the daily cap has its own message and no dialog', async () => {
    routeMock.mockRejectedValue(apiError(ErrorCode.ROUTING_DAILY_LIMIT_REACHED, 429))
    const { result } = await drawTwoPoints()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.error).toBe('planner.error.dailyLimit'))
    expect(result.current.quotaRefusal).toBeNull()
  })

  it('blames the team, not the site, when a team was named', async () => {
    routeMock.mockRejectedValue(apiError(ErrorCode.ROUTE_PLANNER_DISABLED, 400))
    const { result } = await drawTwoPoints('club')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.error).toBe('planner.error.disabled'))
  })

  it('explains a missing route with the straight-line shortcut', async () => {
    routeMock.mockRejectedValue(apiError(ErrorCode.ROUTING_NO_ROUTE, 400))
    const { result } = await drawTwoPoints()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.error).toBe('planner.error.noRoute'))
  })

  it('falls back on the generic message for a non API error', async () => {
    routeMock.mockRejectedValue(new Error('boom'))
    const { result } = await drawTwoPoints()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.error).toBe('planner.error.routing'))
  })
})

describe('useRoutePlanner deletions (B12)', () => {
  /** A router answer that bows the segment, so that it holds routed points between its ends. */
  function bowedRouter() {
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => {
      const coordinates = [[from.lng, from.lat]]
      for (let i = 1; i < 8; i++) {
        const t = i / 8
        coordinates.push([
          from.lng + t * (to.lng - from.lng),
          from.lat + t * (to.lat - from.lat) + 0.002 * Math.sin(Math.PI * t),
        ])
      }
      coordinates.push([to.lng, to.lat])
      return { route: { coordinates } }
    })
  }

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  async function drawThree() {
    bowedRouter()
    const hook = renderHook(() => useRoutePlanner())
    act(() => hook.result.current.addControlPoint(A, false))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    act(() => hook.result.current.addControlPoint(B, false))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(2))
    act(() => hook.result.current.addControlPoint(C, false))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(3))
    routeMock.mockClear()
    return hook
  }

  /** A track loaded from a file: six well spread corners, so that its anchors show at several zooms. */
  const TRACK = [
    [5.0, 45.0, 100],
    [5.02, 45.02, 100],
    [5.04, 45.0, 100],
    [5.05, 45.003, 100],
    [5.06, 45.0, 100],
    [5.08, 45.0, 100],
  ]

  it('removes an inner point with one request from its neighbour to the next, at any zoom', async () => {
    const { result } = await drawThree()
    act(() => result.current.removeControlPoint(result.current.controlPoints[1].idx, false, 16))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).toHaveBeenCalledTimes(1)
    const body = routeMock.mock.calls[0][0]
    expect(body.from.lng).toBeCloseTo(A.lng, 6)
    expect(body.to.lng).toBeCloseTo(C.lng, 6)
    expect(result.current.canUndo).toBe(true)
  })

  it('cuts the start of a drawn route at the next control point, whatever the zoom', async () => {
    const { result } = await drawThree()
    const next = result.current.controlPoints[1]
    act(() => result.current.removeControlPoint(result.current.controlPoints[0].idx, false, 0))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.points[0].id).toBe(next.id)
  })

  it('refuses to cut the start of an import at a zoom where no anchor shows', async () => {
    const hook = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const before = hook.result.current.route
    act(() => hook.result.current.removeControlPoint(0, false, 9))
    await waitFor(() => expect(hook.result.current.error).toBe('planner.error.cutNeedsZoom'))
    expect(hook.result.current.canUndo).toBe(false)
    expect(hook.result.current.route).toBe(before)
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('removes an anchor with one request, and undoing it costs none', async () => {
    bowedRouter()
    const hook = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const points = hook.result.current.route.points
    act(() => hook.result.current.removeAnchor(points[1], points[5]))
    await waitFor(() => expect(hook.result.current.canUndo).toBe(true))
    expect(routeMock).toHaveBeenCalledTimes(1)
    expect(hook.result.current.route.points.some((p) => p.id === points[3].id)).toBe(false)

    act(() => hook.result.current.undo())
    await waitFor(() => expect(hook.result.current.canUndo).toBe(false))
    expect(routeMock).toHaveBeenCalledTimes(1)
    expect(hook.result.current.route.points.some((p) => p.id === points[3].id)).toBe(true)
  })
})

describe('useRoutePlanner straight lines (B6)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('keeps a session-long toggle that draws without the router and is not in the history', async () => {
    const setItem = vi.spyOn(localStorage, 'setItem')
    const { result } = renderHook(() => useRoutePlanner())
    expect(result.current.directMode).toBe(false)
    act(() => result.current.setDirectMode(true))
    expect(result.current.directMode).toBe(true)

    act(() => result.current.addControlPoint(A))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()

    act(() => result.current.undo())
    act(() => result.current.redo())
    act(() => result.current.clearRoute())
    expect(result.current.directMode).toBe(true)
    expect(setItem.mock.calls.some(([key]) => /direct/i.test(String(key)))).toBe(false)
    setItem.mockRestore()
  })

  it('exposes straight and routed legs, and undo / redo keep them without a request', async () => {
    routeMock.mockResolvedValue({
      route: {
        coordinates: [
          [B.lng, B.lat],
          [(B.lng + C.lng) / 2, B.lat + 0.001],
          [C.lng, C.lat],
        ],
      },
    })
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    expect(routeMock).toHaveBeenCalledTimes(1)
    expect(result.current.routeLegsGeoJson?.features.map((f) => f.properties.direct)).toEqual([
      true,
      false,
    ])

    act(() => result.current.undo())
    expect(result.current.route.points.at(-1)!.direct).toBe(true)
    act(() => result.current.redo())
    expect(result.current.route.points.at(-1)!.direct).toBe(false)
    expect(routeMock).toHaveBeenCalledTimes(1)
  })

  it('inherits straight legs on removal, through the hook', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    for (const p of [A, B, C]) {
      act(() => result.current.addControlPoint(p, true))
      await waitFor(() => expect(result.current.route.points.length).toBeGreaterThan(0))
    }
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    act(() => result.current.removeControlPoint(1))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('reports a straight leg longer than the warning threshold', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    expect(result.current.directStats.longest).toBe(0)
    act(() => result.current.addControlPoint(B, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(result.current.directStats.longest).toBeGreaterThan(DIRECT_WARNING_METERS)
    expect(result.current.directStats.count).toBe(1)
  })
})

describe('useRoutePlanner elevation (B1)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('undo and redo hand back the climb of the legs', async () => {
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat, 100],
          [to.lng, to.lat, 150],
        ],
      },
      ascend: 50,
    }))
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.route.ascend).toBe(50))
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.route.ascend).toBe(100))

    act(() => result.current.undo())
    await waitFor(() => expect(result.current.route.ascend).toBe(50))
    expect(result.current.route.points.at(-1)?.legAscend).toBe(50)

    act(() => result.current.redo())
    await waitFor(() => expect(result.current.route.ascend).toBe(100))
    expect(result.current.route.points.at(-1)?.legAscend).toBe(50)
    expect(routeMock).toHaveBeenCalledTimes(2)
  })
})

describe('useRoutePlanner surface (C1a)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('undo and redo hand back the unpaved legs without a request', async () => {
    let unpaved = true
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat, 100],
          [to.lng, to.lat, 100],
        ],
      },
      unpaved: unpaved ? [{ from: 0, to: 1 }] : [],
    }))
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    unpaved = false
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    const classes = () =>
      result.current.route.points
        .slice(1)
        .map((_, i) => edgeSurface(result.current.route.points, i + 1))
    expect(classes()).toEqual(['unpaved', 'paved'])

    act(() => result.current.undo())
    expect(classes()).toEqual(['unpaved'])
    act(() => result.current.redo())
    expect(classes()).toEqual(['unpaved', 'paved'])
    expect(routeMock).toHaveBeenCalledTimes(2)
  })
})

describe('useRoutePlanner move keeping the id of the point', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('is one history entry; undo hands back the old point with no request', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    for (const p of [A, B, C]) {
      act(() => result.current.addControlPoint(p, true))
      await waitFor(() => expect(result.current.controlPoints.length).toBeGreaterThan(0))
    }
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    const [pa, pb, pc] = result.current.controlPoints
    const moved = { lng: B.lng, lat: B.lat + 0.01 }

    act(() => result.current.updateControlPoint(pa, moved, pc, true, pb.id))
    await waitFor(() => expect(result.current.controlPoints[1].lat).toBeCloseTo(moved.lat))
    expect(result.current.controlPoints.map((p) => p.id)).toEqual([pa.id, pb.id, pc.id])

    act(() => result.current.undo())
    expect(result.current.controlPoints[1].lat).toBeCloseTo(B.lat)
    expect(result.current.controlPoints[1].id).toBe(pb.id)
    // 3 additions, 1 move: undoing the move leaves the 3 additions to undo
    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(2)
    expect(routeMock).not.toHaveBeenCalled()
  })
})

describe('useRoutePlanner router tuning (C2)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    routeMock.mockResolvedValue({ route: { coordinates: [[B.lng, B.lat]] } })
    localStorage.clear()
  })

  async function drawFirstPoint(profile = 'BIKE') {
    const hook = renderHook(() => useRoutePlanner())
    act(() => hook.result.current.setRouterProfile(profile as never))
    act(() => hook.result.current.addControlPoint(A, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    return hook
  }

  it('sends no knob until one is set', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    const keys = Object.keys(routeMock.mock.calls[0][0])
    expect(keys).not.toContain('useHills')
    expect(keys).not.toContain('useRoads')
  })

  it('setting a knob sends no request, leaves the history alone, and applies to the next gesture', async () => {
    const { result } = await drawFirstPoint()
    const canUndo = result.current.canUndo
    act(() => result.current.setRouterTuning('useHills', 0))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.canUndo).toBe(canUndo)
    expect(result.current.routerTuning).toEqual({ useHills: 0 })
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(routeMock.mock.calls[0][0]).toMatchObject({ profile: 'BIKE', useHills: 0 })
    expect(Object.keys(routeMock.mock.calls[0][0])).not.toContain('useRoads')
  })

  it('remembers the knobs per profile', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.setRouterTuning('useHills', 0))
    act(() => result.current.setRouterProfile('GRAVEL' as never))
    expect(result.current.routerTuning).toEqual({})
    act(() => result.current.setRouterTuning('useRoads', 1))
    act(() => result.current.setRouterProfile('BIKE' as never))
    expect(result.current.routerTuning).toEqual({ useHills: 0 })
  })

  it('stores a value equal to the profile as absent', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.setRouterTuning('useRoads', 0.5))
    expect(result.current.routerTuning).toEqual({ useRoads: 0.5 })
    act(() => result.current.setRouterTuning('useRoads', 0.25)) // BIKE's own value
    expect(result.current.routerTuning).toEqual({})
  })

  it('snaps a value to the nearest step, a tie going up', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.setRouterTuning('useRoads', 0.75))
    expect(result.current.routerTuning).toEqual({ useRoads: 1 })
    act(() => result.current.setRouterTuning('useHills', 0.6))
    expect(result.current.routerTuning).toEqual({ useRoads: 1 }) // 0.6 reads as 0.25: the default
  })

  it('treats FASTBIKE use_roads 1 as the profile value', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.setRouterProfile('FASTBIKE' as never))
    act(() => result.current.setRouterTuning('useRoads', 1))
    expect(result.current.routerTuning).toEqual({})
  })

  it('resets the current profile only', async () => {
    const { result } = await drawFirstPoint()
    act(() => result.current.setRouterTuning('useHills', 1))
    act(() => result.current.setRouterProfile('MTB' as never))
    act(() => result.current.setRouterTuning('useHills', 0))
    act(() => result.current.resetRouterTuning())
    expect(result.current.routerTuning).toEqual({})
    act(() => result.current.setRouterProfile('BIKE' as never))
    expect(result.current.routerTuning).toEqual({ useHills: 1 })
  })
})

describe('useRoutePlanner saved state (C4a)', () => {
  const TRACK = [
    [5.0, 45.0, 100],
    [5.02, 45.02, 100],
    [5.04, 45.0, 100],
    [5.05, 45.003, 100],
    [5.06, 45.0, 100],
    [5.08, 45.0, 100],
  ]
  const P = { lng: 5.03, lat: 45.03 }

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => {
      const coordinates = [[from.lng, from.lat, 100]]
      for (let i = 1; i < 8; i++) {
        const t = i / 8
        coordinates.push([
          from.lng + t * (to.lng - from.lng),
          from.lat + t * (to.lat - from.lat) + 0.002 * Math.sin(Math.PI * t),
          100,
        ])
      }
      coordinates.push([to.lng, to.lat, 100])
      return { route: { coordinates }, ascend: 0 }
    })
  })

  /** A track opened as an import, a point dragged out between its anchors 1 and 3, and saved. */
  async function savedState() {
    const hook = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const points = hook.result.current.route.points
    act(() => hook.result.current.insertControlPoint(points[1], P, points[3]))
    await waitFor(() => expect(hook.result.current.isDirty).toBe(true))
    return hook.result.current.snapshot().plannerState!
  }

  it('opens on a saved state without any request, clean, with the profile of the state', async () => {
    const state = await savedState()
    routeMock.mockClear()
    const { result } = renderHook(() => useRoutePlanner({ initialState: state }))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.isDirty).toBe(false)
    expect(result.current.canUndo).toBe(false)
    expect(result.current.controlPoints.map((p) => p.manual)).toEqual([true, true, true])
    await waitFor(() => expect(result.current.routerProfile).toBe(state.profile))
  })

  it('adopts the profile of the saved state, whatever the stored one', async () => {
    const state = { ...(await savedState()), profile: 'MTB' as never }
    localStorage.setItem('pedalons-router-profile', JSON.stringify('GRAVEL'))
    const { result } = renderHook(() => useRoutePlanner({ initialState: state }))
    await waitFor(() => expect(result.current.routerProfile).toBe('MTB'))
    expect(result.current.snapshot().plannerState?.profile).toBe('MTB')
  })

  it('falls back on the loaded track when the saved state cannot be read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const state = { version: 2, profile: 'GRAVEL', sources: [], junctions: [], pieces: [] }
    const { result } = renderHook(() =>
      useRoutePlanner({ initialState: state as never, initialTrack: TRACK })
    )
    expect(warn).toHaveBeenCalled()
    expect(result.current.route.points.every((p) => p.imported)).toBe(true)
    warn.mockRestore()
  })

  it('is dirty after a gesture and clean again once undone to the start', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    expect(result.current.isDirty).toBe(false)
    const points = result.current.route.points
    act(() => result.current.insertControlPoint(points[1], P, points[3]))
    await waitFor(() => expect(result.current.isDirty).toBe(true))
    act(() => result.current.undo())
    await waitFor(() => expect(result.current.isDirty).toBe(false))
  })

  it('snapshots the state and the points on demand, with no error', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const clean = result.current.snapshot()
    expect(clean.dirty).toBe(false)
    expect(clean.plannerState?.pieces).toHaveLength(1)
    expect(clean.points.length).toBe(result.current.route.points.length)
    expect(result.current.error).toBeNull()

    expect(renderHook(() => useRoutePlanner()).result.current.snapshot()).toEqual({
      dirty: false,
      plannerState: null,
      points: [],
    })
  })

  it('opens a track without a saved state as an import that can give its file back', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const points = result.current.route.points
    act(() => result.current.insertControlPoint(points[1], P, points[3]))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    routeMock.mockClear()
    const index = result.current.route.points.findIndex((p) => p.manual && p.lng === P.lng)
    act(() => result.current.removeControlPoint(index))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.points.every((p) => p.imported)).toBe(true)

    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(3)
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('does the same after a save and a reopening: the joins and their provenance survived', async () => {
    const state = await savedState()
    const { result } = renderHook(() => useRoutePlanner({ initialState: state }))
    routeMock.mockClear()
    const index = result.current.route.points.findIndex((p) => p.manual && p.lng === P.lng)
    expect(index).toBeGreaterThan(0)
    act(() => result.current.removeControlPoint(index))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.points.every((p) => p.imported)).toBe(true)
  })

  it('draws a straight line, not the file, when the straight mode is asked', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const points = result.current.route.points
    act(() => result.current.insertControlPoint(points[1], P, points[3]))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    routeMock.mockClear()
    const index = result.current.route.points.findIndex((p) => p.manual && p.lng === P.lng)
    act(() => result.current.removeControlPoint(index, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.points.some((p) => p.direct)).toBe(true)
  })

  it('still routes when an anchor is removed', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: TRACK }))
    const points = result.current.route.points
    act(() => result.current.removeAnchor(points[1], points[5]))
    await waitFor(() => expect(result.current.canUndo).toBe(true))
    expect(routeMock).toHaveBeenCalledTimes(1)
  })
})

describe('useRoutePlanner relief of straight lines (B1b)', () => {
  type Pt = typeof A
  const D = { lng: 5.03, lat: 45 }

  /** The elevation service: 3 samples per line, 100 m, 130 m, 110 m, 30 m climbed. */
  function elevationService() {
    lineElevationMock.mockImplementation(async (body: { lines: { from: Pt; to: Pt }[] }) => ({
      lines: body.lines.map(({ from, to }) => ({
        line: encode2([
          [from.lng, from.lat],
          [(from.lng + to.lng) / 2, from.lat],
          [to.lng, to.lat],
        ]),
        ele: encode1([100, 130, 110]),
        climb: encode1([0, 30, 30]),
        dist: 700,
        ascend: 30,
      })),
      elevationFallback: false,
    }))
  }

  async function straight(result: { current: ReturnType<typeof useRoutePlanner> }, ...pts: Pt[]) {
    for (const p of pts) {
      await act(async () => {
        result.current.addControlPoint(p, true)
      })
    }
  }

  async function settle(ms = ELEVATION_DEBOUNCE_MS) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(ms)
    })
  }

  beforeEach(() => {
    vi.useFakeTimers()
    routeMock.mockReset()
    lineElevationMock.mockReset()
    localStorage.clear()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it('reads the relief 300 ms after a straight line, with no routing call', async () => {
    elevationService()
    const { result } = renderHook(() => useRoutePlanner({ teamSlug: 'club' }))
    await straight(result, A, B)
    await settle(ELEVATION_DEBOUNCE_MS - 1)
    expect(lineElevationMock).not.toHaveBeenCalled()
    await settle(1)
    expect(routeMock).not.toHaveBeenCalled()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    expect(lineElevationMock.mock.calls[0][0]).toMatchObject({ teamSlug: 'club' })
    expect(lineElevationMock.mock.calls[0][0].lines).toHaveLength(1)
    // the climb of the service, not the net climb between the ends
    expect(result.current.route.ascend).toBe(30)
    expect(result.current.route.points[1].directProfile).toBeDefined()
    expect(result.current.error).toBeNull()
  })

  it('groups a burst of straight lines in one request', async () => {
    elevationService()
    const { result } = renderHook(() => useRoutePlanner())
    await straight(result, A, B)
    await settle(100)
    await straight(result, C, D)
    await settle(100)
    await straight(result, { lng: 5.04, lat: 45 })
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    expect(lineElevationMock.mock.calls[0][0].lines).toHaveLength(4)
    expect(result.current.route.ascend).toBe(120)
  })

  it('undo and redo ask for nothing again, and the relief is not in the history', async () => {
    elevationService()
    const { result } = renderHook(() => useRoutePlanner())
    await straight(result, A, B, C)
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    expect(result.current.route.ascend).toBe(60)
    // Three gestures, three history entries; the relief added none
    act(() => result.current.undo())
    await settle()
    expect(result.current.route.ascend).toBe(30)
    act(() => result.current.undo())
    act(() => result.current.undo())
    await settle()
    expect(result.current.canUndo).toBe(false)
    expect(result.current.isDirty).toBe(false)
    for (let i = 0; i < 3; i++) act(() => result.current.redo())
    await settle()
    expect(result.current.route.ascend).toBe(60)
    expect(result.current.canRedo).toBe(false)
    expect(result.current.canUndo).toBe(true)
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
  })

  it('keeps the net climb and says nothing when the service fails, and does not ask again', async () => {
    lineElevationMock.mockRejectedValue(apiError(ErrorCode.UNKNOWN, 503))
    const { result } = renderHook(() => useRoutePlanner())
    await straight(result, A, B)
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBeNull()
    expect(result.current.route.points[1].directProfile).toBeUndefined()
    expect(result.current.route.ascend).toBe(0)
    await settle(2000)
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    // another edge is asked for, the failed one is not
    await straight(result, C)
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(2)
    expect(lineElevationMock.mock.calls[1][0].lines).toHaveLength(1)
  })

  it('switches off for the session on a 404 (old backend)', async () => {
    lineElevationMock.mockRejectedValue(new ApiClientError(404, { code: ErrorCode.NOT_FOUND }))
    const { result } = renderHook(() => useRoutePlanner())
    await straight(result, A, B)
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    await straight(result, C)
    await settle(2000)
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    expect(result.current.error).toBeNull()
  })

  it('applies an answer that came back during an operation once it is over', async () => {
    elevationService()
    const { result } = renderHook(() => useRoutePlanner())
    await straight(result, A, B)
    // The answer is held back until the operation below is running
    let release: () => void = () => {}
    const held = new Promise<void>((resolve) => (release = resolve))
    const service = lineElevationMock.getMockImplementation()!
    lineElevationMock.mockImplementation(async (body: never) => {
      await held
      return service(body)
    })
    await settle()
    expect(lineElevationMock).toHaveBeenCalledTimes(1)
    // A routed gesture starts and stays pending
    let finish: (v: unknown) => void = () => {}
    routeMock.mockImplementation(() => new Promise((resolve) => (finish = resolve)))
    act(() => result.current.addControlPoint(C, false))
    await settle(0)
    expect(result.current.isLoading).toBe(true)
    await act(async () => {
      release()
      await vi.advanceTimersByTimeAsync(0)
    })
    // not applied under the operation
    expect(result.current.route.points[1].directProfile).toBeUndefined()
    await act(async () => {
      finish({
        route: {
          coordinates: [
            [B.lng, B.lat, 110],
            [C.lng, C.lat, 115],
          ],
        },
        ascend: 5,
      })
      await vi.advanceTimersByTimeAsync(0)
    })
    await settle(0)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.route.points[1].directProfile).toBeDefined()
    // 30 m of the straight line + 5 m of the routed leg
    expect(result.current.route.ascend).toBe(35)
  })
})

describe('useRoutePlanner route points (C3e)', () => {
  const AT = { lng: 5.005, lat: 45, distance: 393 }
  const FIELDS = { type: 'CAFE', name: 'Café', description: '' } as const

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  /** A route of two straight points, drawn without the router. */
  async function drawn(options: Parameters<typeof useRoutePlanner>[0] = {}) {
    const hook = renderHook(() => useRoutePlanner(options))
    act(() => hook.result.current.addControlPoint(A, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    act(() => hook.result.current.addControlPoint(B, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(2))
    return hook
  }

  it('adds, edits, moves and removes without any router call, one history entry each', async () => {
    const { result } = await drawn()
    let key: string | null = null
    act(() => {
      key = result.current.addWaypoint(AT, FIELDS)
    })
    expect(key).toMatch(/^w-/)
    expect(result.current.waypoints).toHaveLength(1)
    act(() => result.current.updateWaypoint(key!, { name: 'Café du Port' }))
    act(() => result.current.moveWaypoint(key!, { lng: 5.006, lat: 45 }, 471))
    expect(result.current.waypoints[0]).toMatchObject({
      name: 'Café du Port',
      lng: 5.006,
      hint: { distance: 471 },
    })
    act(() => {
      expect(result.current.removeWaypoint(key!)).toBe(true)
    })
    expect(result.current.waypoints).toHaveLength(0)
    expect(routeMock).not.toHaveBeenCalled()

    // 2 control points + 4 operations: four undos take the operations back, one by one
    act(() => result.current.undo())
    expect(result.current.waypoints).toHaveLength(1)
    act(() => result.current.undo())
    expect(result.current.waypoints[0].lng).toBe(5.005)
    act(() => result.current.undo())
    expect(result.current.waypoints[0].name).toBe('Café')
    act(() => result.current.undo())
    expect(result.current.waypoints).toHaveLength(0)
    expect(result.current.controlPoints).toHaveLength(2)
    act(() => result.current.redo())
    expect(result.current.waypoints).toHaveLength(1)
  })

  it('shares the history with the track: undo takes them back in the order they were made', async () => {
    const { result } = await drawn()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    act(() => result.current.addControlPoint(C, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(2)
    expect(result.current.waypoints).toHaveLength(1)
    act(() => result.current.undo())
    expect(result.current.waypoints).toHaveLength(0)
    expect(result.current.controlPoints).toHaveLength(2)
  })

  it('refuses a no-op and a point past the 500', async () => {
    const { result } = await drawn()
    let key: string | null = null
    act(() => {
      key = result.current.addWaypoint(AT, FIELDS)
    })
    act(() => result.current.updateWaypoint(key!, { name: 'Café' }))
    act(() => result.current.moveWaypoint(key!, { lng: AT.lng, lat: AT.lat }, 393))
    act(() => {
      expect(result.current.removeWaypoint('w-unknown')).toBe(false)
    })
    // one operation in the history on top of the two control points
    act(() => result.current.undo())
    expect(result.current.waypoints).toHaveLength(0)
    expect(result.current.controlPoints).toHaveLength(2)
  })

  it('stops at 500 points', async () => {
    const { result } = await drawn()
    for (let i = 0; i < 500; i++) {
      act(() => {
        result.current.addWaypoint(AT, FIELDS)
      })
    }
    expect(result.current.waypoints).toHaveLength(500)
    let key: string | null = 'x'
    act(() => {
      key = result.current.addWaypoint(AT, FIELDS)
    })
    expect(key).toBeNull()
    expect(result.current.waypoints).toHaveLength(500)
  })

  it('is refused while a calculation runs', async () => {
    const { result } = await drawn()
    pendingRouter()
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    let key: string | null = 'x'
    act(() => {
      key = result.current.addWaypoint(AT, FIELDS)
    })
    expect(key).toBeNull()
    expect(result.current.waypoints).toHaveLength(0)
    act(() => result.current.undo())
  })

  describe('what is saved', () => {
    const initialTrack = [
      [5, 45, 100, 0],
      [5.01, 45, 100, 786],
    ]
    const stored = {
      id: '0abc',
      geometry: { type: 'Point', coordinates: [5.005, 45] },
      name: 'Café',
      type: 'CAFE',
      origin: 'IMPORTED',
      distance: 393,
    } as never

    it('sends nothing of the route points nor of the track when nothing was touched', () => {
      const { result } = renderHook(() =>
        useRoutePlanner({ initialTrack, initialWaypoints: [stored], initialWaypointsTotal: 786 })
      )
      expect(result.current.waypoints).toHaveLength(1)
      expect(result.current.snapshot().waypoints).toBeUndefined()
      expect(result.current.snapshot().dirty).toBe(false)
    })

    it('a point operation alone touches the list, not the track', () => {
      const { result } = renderHook(() =>
        useRoutePlanner({ initialTrack, initialWaypoints: [stored], initialWaypointsTotal: 786 })
      )
      const key = result.current.waypoints[0].key
      act(() => result.current.updateWaypoint(key, { name: 'Terrasse' }))
      const snapshot = result.current.snapshot()
      expect(snapshot.dirty).toBe(false)
      expect(snapshot.file).toBeUndefined()
      // the whole list, with the id of the existing point, and no origin for it
      expect(snapshot.waypoints).toEqual([
        {
          id: '0abc',
          position: { lng: 5.005, lat: 45 },
          type: 'CAFE',
          name: 'Terrasse',
          description: undefined,
          distance: expect.closeTo(393, -1),
          origin: undefined,
        },
      ])
      expect(result.current.isDirty).toBe(true)
    })

    it('an undo back to the opening list is not a touch', () => {
      const { result } = renderHook(() =>
        useRoutePlanner({ initialTrack, initialWaypoints: [stored] })
      )
      const key = result.current.waypoints[0].key
      act(() => result.current.removeWaypoint(key))
      expect(result.current.snapshot().waypoints).toEqual([])
      act(() => result.current.undo())
      expect(result.current.snapshot().waypoints).toBeUndefined()
    })
  })

  it('follows a recalculated track: same positions, the distance and the state off the track move', async () => {
    const { result } = await drawn()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    const before = result.current.waypoints
    expect(result.current.placedWaypoints[0].distance).not.toBeNull()
    // B is dragged 1.1 km to the north: the line no longer passes near the point
    const [first, last] = result.current.controlPoints
    act(() =>
      result.current.updateControlPoint(first, { lng: B.lng, lat: 45.01 }, undefined, true, last.id)
    )
    await waitFor(() => expect(result.current.route.points.at(-1)!.lat).toBe(45.01))
    expect(result.current.waypoints).toBe(before)
    expect(result.current.placedWaypoints[0]).toMatchObject({ lng: 5.005, lat: 45, distance: null })
    expect(routeMock).not.toHaveBeenCalled()
    // and back on the track after an undo
    act(() => result.current.undo())
    expect(result.current.placedWaypoints[0].distance).not.toBeNull()
  })

  it('keeps the points when the route is cleared, off the track', async () => {
    const { result } = await drawn()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    act(() => result.current.clearRoute())
    expect(result.current.controlPoints).toHaveLength(0)
    expect(result.current.waypoints).toHaveLength(1)
    expect(result.current.placedWaypoints[0].distance).toBeNull()
    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(2)
    expect(result.current.placedWaypoints[0].distance).not.toBeNull()
  })
})

describe('useRoutePlanner routing engine', () => {
  const OFFERS = [
    {
      engine: 'STADIA',
      profiles: ['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE', 'MOTORCYCLE'],
    },
    { engine: 'PEDALONS', profiles: ['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB'] },
  ]

  beforeEach(() => {
    routeMock.mockReset()
    routeMock.mockResolvedValue({ route: { coordinates: [[B.lng, B.lat]] } })
    offersMock.mockReset()
    offersMock.mockReturnValue(OFFERS)
    // The test setup's localStorage is an empty mock: a stored value is given through getItem
    vi.mocked(localStorage.getItem).mockReset()
    vi.mocked(localStorage.setItem).mockReset()
  })

  afterEach(() => vi.mocked(localStorage.getItem).mockReset())

  function stored(value: string) {
    vi.mocked(localStorage.getItem).mockImplementation((key) =>
      key === 'pedalons-router-engine' ? value : null
    )
  }

  async function drawFirstPoint(profile: string) {
    const hook = renderHook(() => useRoutePlanner({ teamSlug: 'les-mollets' }))
    act(() => hook.result.current.setRouterProfile(profile as never))
    act(() => hook.result.current.addControlPoint(A, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    return hook
  }

  it('offers the choice for a bicycle profile and not for the others, with the team flag', async () => {
    const { result } = await drawFirstPoint('GRAVEL')
    expect(result.current.engineChoice).toMatchObject({ value: 'PEDALONS', team: true })
    act(() => result.current.setRouterProfile('RUN_HIKE' as never))
    expect(result.current.engineChoice).toBeUndefined()
  })

  it('offers nothing when the engine is not on offer', async () => {
    offersMock.mockReturnValue([OFFERS[0]])
    const { result } = await drawFirstPoint('BIKE')
    expect(result.current.engineChoice).toBeUndefined()
  })

  it('sends PEDALONS by default where it is on offer', async () => {
    const { result } = await drawFirstPoint('BIKE')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(routeMock.mock.calls[0][0]).toMatchObject({ profile: 'BIKE', engine: 'PEDALONS' })
  })

  it('sends no engine once Standard is chosen', async () => {
    const { result } = await drawFirstPoint('BIKE')
    act(() => result.current.engineChoice?.onChange('STADIA' as never))
    expect(localStorage.setItem).toHaveBeenCalledWith('pedalons-router-engine', '"STADIA"')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(Object.keys(routeMock.mock.calls[0][0])).not.toContain('engine')
  })

  it('choosing PEDALONS sends no request, keeps the history, is stored per device and applies to the next gesture', async () => {
    stored('"STADIA"')
    const { result } = await drawFirstPoint('BIKE')
    const canUndo = result.current.canUndo
    act(() => result.current.engineChoice?.onChange('PEDALONS' as never))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.canUndo).toBe(canUndo)
    expect(localStorage.setItem).toHaveBeenCalledWith('pedalons-router-engine', '"PEDALONS"')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(routeMock.mock.calls[0][0]).toMatchObject({ profile: 'BIKE', engine: 'PEDALONS' })
  })

  const AVOID_OFFERS = () => [
    OFFERS[0],
    { ...OFFERS[1], options: ['USE_ROADS', 'AVOID_MAIN_ROADS'] },
  ]

  async function sentAfterSecondPoint(profile: string) {
    const { result } = await drawFirstPoint(profile)
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    return { result, sent: routeMock.mock.calls[0][0] as Record<string, unknown> }
  }

  it('avoids main roads by default for a calm profile, where PEDALONS accepts it', async () => {
    offersMock.mockReturnValue(AVOID_OFFERS())
    const { sent } = await sentAfterSecondPoint('BIKE')
    expect(sent).toMatchObject({ engine: 'PEDALONS', avoidMainRoads: true })
  })

  it('sends no avoidance once Circulation is Direct', async () => {
    offersMock.mockReturnValue(AVOID_OFFERS())
    const { result } = await drawFirstPoint('BIKE')
    act(() => result.current.setRouterTuning('useRoads', 1))
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    const sent = routeMock.mock.calls[0][0]
    expect(sent).toMatchObject({ engine: 'PEDALONS', useRoads: 1 })
    expect(Object.keys(sent)).not.toContain('avoidMainRoads')
  })

  it('sends no avoidance with Standard, even calm', async () => {
    offersMock.mockReturnValue(AVOID_OFFERS())
    stored('"STADIA"')
    const { sent } = await sentAfterSecondPoint('BIKE')
    expect(Object.keys(sent)).not.toContain('engine')
    expect(Object.keys(sent)).not.toContain('avoidMainRoads')
  })

  it('sends no avoidance when the engine does not offer the option', async () => {
    const { sent } = await sentAfterSecondPoint('BIKE')
    expect(sent).toMatchObject({ engine: 'PEDALONS' })
    expect(Object.keys(sent)).not.toContain('avoidMainRoads')
  })

  it('no longer reads the old avoid-main-roads switch', async () => {
    offersMock.mockReturnValue(AVOID_OFFERS())
    vi.mocked(localStorage.getItem).mockImplementation((key) =>
      key === 'pedalons-router-avoid-main-roads' ? 'true' : null
    )
    const { sent } = await sentAfterSecondPoint('FASTBIKE')
    expect(Object.keys(sent)).not.toContain('avoidMainRoads')
  })

  it('reads the stored choice back', () => {
    stored('"PEDALONS"')
    const { result } = renderHook(() => useRoutePlanner())
    expect(result.current.engineChoice?.value).toBe('PEDALONS')
  })

  it('sends no engine for a profile it does not serve, nor when the offer is gone', async () => {
    stored('"PEDALONS"')
    const { result } = await drawFirstPoint('RUN_HIKE')
    act(() => result.current.addControlPoint(B, false))
    await waitFor(() => expect(routeMock).toHaveBeenCalledTimes(1))
    expect(Object.keys(routeMock.mock.calls[0][0])).not.toContain('engine')
  })

  it('falls back on the default for a stored value it does not know', () => {
    stored('"valhalla"')
    const { result } = renderHook(() => useRoutePlanner())
    expect(result.current.engineChoice?.value).toBe('PEDALONS')
  })
})

describe('useRoutePlanner recalculation (WEB-202)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    offersMock.mockReset()
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat, 100],
          [(from.lng + to.lng) / 2, from.lat + 0.0005, 110],
          [to.lng, to.lat, 100],
        ],
      },
      ascend: 10,
    }))
    localStorage.clear()
  })

  /** A, B and C drawn by road: two routed legs. */
  async function drawRoute() {
    const hook = renderHook(() => useRoutePlanner())
    // BIKE: its own useRoads (0.25) is not the one the tests set
    act(() => hook.result.current.setRouterProfile('BIKE' as never))
    act(() => hook.result.current.addControlPoint(A, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    act(() => hook.result.current.addControlPoint(B, false))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(2))
    act(() => hook.result.current.addControlPoint(C, false))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(3))
    routeMock.mockClear()
    return hook
  }

  it('routes every routed leg again with the current settings, as one history entry', async () => {
    const { result } = await drawRoute()
    expect(result.current.recalcScope.legs).toBe(2)
    expect(result.current.recalculated).toBe(false)
    act(() => result.current.setRouterTuning('useRoads', 1))
    const entries = result.current.editMark
    let applied = false
    await act(async () => {
      applied = await result.current.recalculate()
    })
    expect(applied).toBe(true)
    expect(routeMock).toHaveBeenCalledTimes(2)
    for (const [body] of routeMock.mock.calls) expect(body).toMatchObject({ useRoads: 1 })
    expect(result.current.editMark).not.toBe(entries)
    expect(result.current.recalculated).toBe(true)
    expect(result.current.isLoading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('undo gives the previous route back without any request, and forgets the recalculation', async () => {
    const { result } = await drawRoute()
    const before = result.current.route
    await act(async () => {
      await result.current.recalculate()
    })
    expect(result.current.recalculated).toBe(true)
    routeMock.mockClear()
    act(() => result.current.undo())
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.recalculated).toBe(false)
    expect(result.current.route).not.toBe(before) // restored from the history copy
    expect(result.current.route.points.map((p) => [p.lng, p.lat])).toEqual(
      before.points.map((p) => [p.lng, p.lat])
    )
  })

  it('a setting change brings the button back', async () => {
    const { result } = await drawRoute()
    await act(async () => {
      await result.current.recalculate()
    })
    expect(result.current.recalculated).toBe(true)
    act(() => result.current.setRouterTuning('useRoads', 1))
    expect(result.current.recalculated).toBe(false)
  })

  it('does nothing on a route opened from a track: no request, no history entry', async () => {
    const track = [
      [5, 45, 100],
      [5.005, 45, 100],
      [5.01, 45, 100],
    ]
    const { result } = renderHook(() => useRoutePlanner({ initialTrack: track }))
    expect(result.current.recalcScope.legs).toBe(0)
    const mark = result.current.editMark
    let applied = true
    await act(async () => {
      applied = await result.current.recalculate()
    })
    expect(applied).toBe(false)
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.editMark).toBe(mark)
    expect(result.current.canUndo).toBe(false)
  })

  it('leaves a straight leg alone', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    act(() => result.current.addControlPoint(A, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    act(() => result.current.addControlPoint(B, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    act(() => result.current.addControlPoint(C, false))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    routeMock.mockClear()
    expect(result.current.recalcScope.legs).toBe(1)
    expect(result.current.recalcScope.keeps).toBe(true)
    await act(async () => {
      await result.current.recalculate()
    })
    expect(routeMock).toHaveBeenCalledTimes(1)
    expect(routeMock.mock.calls[0][0]).toMatchObject({ from: B, to: C })
    expect(result.current.route.points[1].direct).toBe(true)
  })

  it('a refusal at a spent quota leaves the route as it was and hands it to the view', async () => {
    const details = {
      type: 'PLANNER_QUOTA_REACHED',
      scope: 'TEAM',
      limit: 20,
      current: 20,
      resetsOn: '2026-12-01',
      teamName: 'Club',
    } as const
    const { result } = await drawRoute()
    const route = result.current.route
    const mark = result.current.editMark
    routeMock.mockReset()
    routeMock.mockRejectedValue(
      new ApiClientError(403, { code: ErrorCode.PLANNER_QUOTA_REACHED, errorDetails: details })
    )
    let applied = true
    await act(async () => {
      applied = await result.current.recalculate()
    })
    expect(applied).toBe(false)
    expect(result.current.quotaRefusal).toEqual(details)
    expect(result.current.error).toBe('planner.error.quotaReached')
    expect(result.current.route).toBe(route)
    expect(result.current.editMark).toBe(mark)
    expect(result.current.recalculated).toBe(false)
  })

  it('undo while it runs cancels it and keeps the history', async () => {
    const { result } = await drawRoute()
    const mark = result.current.editMark
    pendingRouter()
    let outcome: Promise<boolean> = Promise.resolve(true)
    act(() => {
      outcome = result.current.recalculate()
    })
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    act(() => result.current.undo())
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    await expect(outcome).resolves.toBe(false)
    expect(result.current.editMark).toBe(mark)
    expect(result.current.recalculated).toBe(false)
    expect(result.current.error).toBeNull()
  })
})

describe('useRoutePlanner back to the start (B2a)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  async function drawThreeStraightPoints() {
    const hook = renderHook(() => useRoutePlanner())
    for (const [k, p] of [A, B, C].entries()) {
      act(() => hook.result.current.addControlPoint(p, true))
      await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(k + 1))
    }
    return hook
  }

  it('is not offered under two points', async () => {
    const { result } = renderHook(() => useRoutePlanner())
    expect(result.current.canReturnToStart).toBe(false)
    act(() => result.current.addControlPoint(A, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(1))
    expect(result.current.canReturnToStart).toBe(false)
    act(() => result.current.returnToStart())
    expect(result.current.canUndo).toBe(true) // only the first point's entry
    expect(result.current.controlPoints).toHaveLength(1)
  })

  it('is one routed request and one history entry; undo and redo cost none', async () => {
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat],
          [(from.lng + to.lng) / 2, from.lat + 0.001],
          [to.lng, to.lat],
        ],
      },
    }))
    const { result } = await drawThreeStraightPoints()
    expect(result.current.canReturnToStart).toBe(true)

    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(4))
    expect(routeMock).toHaveBeenCalledTimes(1)
    expect(routeMock.mock.calls[0][0]).toMatchObject({ to: { lng: A.lng, lat: A.lat } })
    const end = result.current.controlPoints.at(-1)!
    expect([end.lng, end.lat]).toEqual([A.lng, A.lat])
    expect(result.current.canReturnToStart).toBe(false)

    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(3)
    expect(result.current.canReturnToStart).toBe(true)
    act(() => result.current.redo())
    expect(result.current.controlPoints).toHaveLength(4)
    expect(routeMock).toHaveBeenCalledTimes(1)
  })

  it('draws a straight leg without a request under « Ligne droite »', async () => {
    const { result } = await drawThreeStraightPoints()
    act(() => result.current.setDirectMode(true))
    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(4))
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.points.at(-1)!.direct).toBe(true)
  })

  it('is disabled and ignored while a calculation runs', async () => {
    const { result } = await drawThreeStraightPoints()
    pendingRouter()
    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    expect(result.current.canReturnToStart).toBe(false)
    act(() => result.current.returnToStart())
    expect(routeMock).toHaveBeenCalledTimes(1)
  })
})

describe('useRoutePlanner initialStart (WEB-260)', () => {
  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it('opens on a single point, without a router call and with nothing to undo', () => {
    const { result } = renderHook(() => useRoutePlanner({ initialStart: A }))
    expect(result.current.controlPoints).toHaveLength(1)
    expect(result.current.controlPoints[0]).toMatchObject({ lng: A.lng, lat: A.lat })
    expect(result.current.canUndo).toBe(false)
    expect(result.current.isDirty).toBe(false)
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('draws the next click from that start', async () => {
    const { result } = renderHook(() => useRoutePlanner({ initialStart: A }))
    act(() => result.current.addControlPoint(B, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(2))
    expect(result.current.controlPoints[0]).toMatchObject({ lng: A.lng, lat: A.lat })
  })

  it('yields to a loaded track', () => {
    const track = [
      [6, 46, 0, 0],
      [6.01, 46, 0, 770],
    ]
    const { result } = renderHook(() => useRoutePlanner({ initialStart: A, initialTrack: track }))
    expect(result.current.controlPoints[0]).toMatchObject({ lng: 6, lat: 46 })
  })
})

describe('useRoutePlanner reverse and out-and-back (WEB-350)', () => {
  // On the detour of the first leg
  const AT = { lng: 5.005, lat: 45.001, distance: 400 }
  const FIELDS = { type: 'CAFE', name: 'Café', description: '' } as const

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
    // A detour north of every leg, so that the routed points are kept by the simplification
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat, 100],
          [(from.lng + to.lng) / 2, from.lat + 0.001, 110],
          [to.lng, to.lat, 100],
        ],
      },
      ascend: 10,
    }))
  })

  async function drawThreePoints() {
    const hook = renderHook(() => useRoutePlanner())
    for (const [k, p] of [A, B, C].entries()) {
      act(() => hook.result.current.addControlPoint(p))
      await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(k + 1))
    }
    routeMock.mockClear()
    return hook
  }

  const coords = (points: { lng: number; lat: number }[]) => points.map((p) => [p.lng, p.lat])

  it('deletes a control point of a reversed trace of straight lines, which stay straight (WEB-350)', async () => {
    const D = { lng: 5.03, lat: 45 }
    const hook = renderHook(() => useRoutePlanner())
    for (const [k, p] of [A, B, C, D].entries()) {
      act(() => hook.result.current.addControlPoint(p, true))
      await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(k + 1))
    }
    const { result } = hook
    expect(result.current.route.points.slice(1).every((p) => p.direct)).toBe(true)
    // Without the engine: the geometry reversal, every point of one source
    await act(async () => {
      await result.current.reverse()
    })
    expect(coords(result.current.route.points)).toEqual(coords([D, C, B, A]))
    routeMock.mockClear()
    // C is an inner control point now: it must not be given back as a file's vertex
    act(() => result.current.removeControlPoint(1))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    expect(coords(result.current.route.points)).toEqual(coords([D, B, A]))
    expect(result.current.route.points.slice(1).every((p) => p.direct)).toBe(true)
    expect(result.current.route.points.every((p) => p.manual)).toBe(true)
  })

  it('reverses without a request, as one history entry; undo and redo cost none', async () => {
    const { result } = await drawThreePoints()
    expect(result.current.canReverse).toBe(true)
    const before = coords(result.current.route.points)
    const dist = result.current.route.dist

    let applied = false
    await act(async () => {
      applied = await result.current.reverse()
    })
    expect(applied).toBe(true)
    expect(routeMock).not.toHaveBeenCalled()
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    expect(result.current.route.dist).toBeCloseTo(dist, 6)
    // Saved as an imported piece of the new source
    const state = result.current.snapshot().plannerState!
    expect(state.sources).toHaveLength(1)
    expect(state.pieces.every((p) => p.mode === 'IMPORTED')).toBe(true)

    act(() => result.current.undo())
    expect(coords(result.current.route.points)).toEqual(before)
    act(() => result.current.redo())
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    act(() => result.current.undo())
    act(() => result.current.undo()) // the third point
    expect(result.current.controlPoints).toHaveLength(2)
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('counts a route point from the other end once reversed, without moving it', async () => {
    const { result } = await drawThreePoints()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    const total = result.current.route.dist
    const d = result.current.placedWaypoints[0].distance!
    expect(d).toBeGreaterThan(0)
    await act(async () => {
      await result.current.reverse()
    })
    const [w] = result.current.waypoints
    expect([w.lng, w.lat]).toEqual([AT.lng, AT.lat])
    expect(w.hint!.distance).toBeCloseTo(total - d, 3)
    expect(result.current.placedWaypoints[0].distance!).toBeCloseTo(total - d, 0)
    // One undo gives back the trace and the hint together
    act(() => result.current.undo())
    expect(result.current.placedWaypoints[0].distance!).toBeCloseTo(d, 3)
  })

  it('adds the way back without a request; the route points stay on the way out', async () => {
    const { result } = await drawThreePoints()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    const d = result.current.placedWaypoints[0].distance!
    const dist = result.current.route.dist
    expect(result.current.canOutAndBack).toBe(true)
    await act(async () => {
      await result.current.outAndBack()
    })
    expect(routeMock).not.toHaveBeenCalled()
    expect(result.current.route.dist).toBeCloseTo(2 * dist, 6)
    expect(coords(result.current.controlPoints)).toEqual(coords([A, B, C, B, A]))
    expect(result.current.placedWaypoints[0].distance!).toBeCloseTo(d, 3)
    expect(result.current.canOutAndBack).toBe(false)
    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(3)
  })

  it('is disabled and ignored while a calculation runs', async () => {
    const { result } = await drawThreePoints()
    pendingRouter()
    act(() => result.current.addControlPoint({ lng: 5.03, lat: 45 }))
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    expect(result.current.canReverse).toBe(false)
    expect(result.current.canOutAndBack).toBe(false)
    let applied = true
    await act(async () => {
      applied = await result.current.reverse()
    })
    expect(applied).toBe(false)
    expect(coords(result.current.controlPoints)).toEqual(coords([A, B, C]))
  })

  it('refuses an out-and-back past the 8 sources a state carries, reverses still', async () => {
    // Eight files side by side, each its own source
    const sources = Array.from({ length: 8 }, (_, k) =>
      sourceOf([
        [5 + k * 0.01, 45, 100],
        [5 + k * 0.01 + 0.005, 45.002, 100],
      ])
    )
    const initialState = serializePlannerState(
      routeFromSources(sources, 0),
      sources,
      RouterProfile.FASTBIKE
    )!
    expect(initialState.sources).toHaveLength(8)
    const { result } = renderHook(() => useRoutePlanner({ initialState }))
    const before = coords(result.current.route.points)
    let applied = true
    await act(async () => {
      applied = await result.current.outAndBack()
    })
    expect(applied).toBe(false)
    expect(result.current.error).toBe('planner.reverse.tooManySources')
    expect(coords(result.current.route.points)).toEqual(before)
    expect(result.current.canUndo).toBe(false)

    await act(async () => {
      applied = await result.current.reverse()
    })
    expect(applied).toBe(true)
    expect(result.current.snapshot().plannerState!.sources).toHaveLength(1)
  })
})

describe('useRoutePlanner reverse fitted on the network (WEB-350)', () => {
  const OFFERS = [
    { engine: 'STADIA', profiles: ['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB', 'RUN_HIKE'] },
    {
      engine: 'PEDALONS',
      profiles: ['BIKE', 'FASTBIKE', 'GRAVEL', 'MTB'],
      options: ['USE_ROADS', 'AVOID_MAIN_ROADS', 'MATCH'],
    },
  ]
  const FLAG_LINE = encode2([
    [5.0, 45.0],
    [5.001, 45.0],
  ])
  const AT = { lng: 5.005, lat: 45.001, distance: 400 }
  const FIELDS = { type: 'CAFE', name: 'Café', description: '' } as const
  const coords = (points: { lng: number; lat: number }[]) => points.map((p) => [p.lng, p.lat])

  beforeEach(() => {
    routeMock.mockReset()
    routerMatchMock.mockReset()
    offersMock.mockReset()
    offersMock.mockReturnValue(OFFERS)
    localStorage.clear()
    routeMock.mockImplementation(async ({ from, to }: { from: typeof A; to: typeof A }) => ({
      route: {
        coordinates: [
          [from.lng, from.lat, 100],
          [(from.lng + to.lng) / 2, from.lat + 0.001, 110],
          [to.lng, to.lat, 100],
        ],
      },
      ascend: 10,
    }))
    // The engine answers every line with itself, and flags a stretch on the first
    routerMatchMock.mockImplementation(async (request: { lines: string[] }) => ({
      tracks: request.lines.map((line, j) => ({
        track: { line, dist: 1000, ascend: 5 },
        flags: j === 0 ? [{ kind: 'ON_FOOT', line: FLAG_LINE, lengthM: 70, addedM: 800 }] : [],
      })),
      elevationFallback: false,
    }))
  })

  afterEach(() => offersMock.mockReset())

  async function drawThreePoints(options?: { teamSlug?: string }) {
    const hook = renderHook(() => useRoutePlanner(options))
    for (const [k, p] of [A, B, C].entries()) {
      act(() => hook.result.current.addControlPoint(p))
      await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(k + 1))
    }
    routeMock.mockClear()
    return hook
  }

  async function apply(run: () => Promise<boolean>) {
    let applied = false
    await act(async () => {
      applied = await run()
    })
    return applied
  }

  it('sends the trace the other way in one request, with the profile and the team', async () => {
    const { result } = await drawThreePoints({ teamSlug: 'club' })
    const before = coords(result.current.route.points)
    expect(await apply(() => result.current.reverse())).toBe(true)
    expect(routerMatchMock).toHaveBeenCalledTimes(1)
    const [request] = routerMatchMock.mock.calls[0]
    expect(request).toMatchObject({ profile: 'FASTBIKE', teamSlug: 'club' })
    expect(request.lines).toHaveLength(1)
    expect(decode2(request.lines[0]).map((c) => [c[0], c[1]])).toEqual([...before].reverse())
    expect(routeMock).not.toHaveBeenCalled()
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    expect(result.current.matchOutcome).toMatchObject({ fitted: 1, kept: 0 })
    expect(result.current.matchOutcome!.flags).toHaveLength(1)
    // Routed legs were reversed: what is saved still counts in the planner quota
    const state = result.current.snapshot().plannerState!
    expect(state.sources.every((source) => source.generated === true)).toBe(true)
    expect(state.pieces.every((piece) => piece.mode === 'IMPORTED')).toBe(true)
  })

  it('sends no team slug from the GPX tools', async () => {
    const { result } = await drawThreePoints()
    await apply(() => result.current.reverse())
    expect(routerMatchMock.mock.calls[0][0].teamSlug).toBeUndefined()
  })

  it('is one history entry: undo and redo cost no request, and carry the flags', async () => {
    const { result } = await drawThreePoints()
    const before = coords(result.current.route.points)
    await apply(() => result.current.reverse())
    const flags = result.current.matchOutcome
    expect(flags).not.toBeNull()
    act(() => result.current.undo())
    expect(coords(result.current.route.points)).toEqual(before)
    expect(result.current.matchOutcome).toBeNull()
    act(() => result.current.redo())
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    expect(result.current.matchOutcome).toBe(flags)
    act(() => result.current.undo())
    act(() => result.current.undo())
    expect(result.current.controlPoints).toHaveLength(2)
    expect(routerMatchMock).toHaveBeenCalledTimes(1)
    expect(routeMock).not.toHaveBeenCalled()
  })

  it('clears the flags at the next edit, and an undo of that edit gives them back', async () => {
    const { result } = await drawThreePoints()
    await apply(() => result.current.reverse())
    const flags = result.current.matchOutcome
    act(() => result.current.addControlPoint({ lng: 5.03, lat: 45 }, true))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(4))
    expect(result.current.matchOutcome).toBeNull()
    act(() => result.current.undo())
    expect(result.current.matchOutcome).toBe(flags)
  })

  it('keeps the flags through an edit of the route points', async () => {
    const { result } = await drawThreePoints()
    await apply(() => result.current.reverse())
    const flags = result.current.matchOutcome
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    expect(result.current.matchOutcome).toBe(flags)
  })

  it('does not move a route point, and counts it from the other end', async () => {
    const { result } = await drawThreePoints()
    act(() => {
      result.current.addWaypoint(AT, FIELDS)
    })
    const total = result.current.route.dist
    const d = result.current.placedWaypoints[0].distance!
    await apply(() => result.current.reverse())
    const [w] = result.current.waypoints
    expect([w.lng, w.lat]).toEqual([AT.lng, AT.lat])
    expect(w.hint!.distance).toBeCloseTo(total - d, 3)
    act(() => result.current.undo())
    expect(result.current.placedWaypoints[0].distance!).toBeCloseTo(d, 3)
  })

  it('asks only for the way back of an out-and-back, the way out untouched', async () => {
    const { result } = await drawThreePoints()
    const out = coords(result.current.route.points)
    expect(await apply(() => result.current.outAndBack())).toBe(true)
    expect(routerMatchMock).toHaveBeenCalledTimes(1)
    const sent = decode2(routerMatchMock.mock.calls[0][0].lines[0]).map((c) => [c[0], c[1]])
    expect(sent).toEqual([...out].reverse())
    expect(coords(result.current.route.points).slice(0, out.length)).toEqual(out)
    expect(result.current.matchOutcome).toMatchObject({ fitted: 1 })
    act(() => result.current.undo())
    expect(coords(result.current.route.points)).toEqual(out)
    expect(result.current.matchOutcome).toBeNull()
  })

  it.each([
    ['the engine does not offer the option', [OFFERS[0], { ...OFFERS[1], options: ['USE_ROADS'] }]],
    ['the offers are not known yet', undefined],
  ])('is the geometry alone when %s, with no request', async (_name, offers) => {
    offersMock.mockReturnValue(offers)
    const { result } = await drawThreePoints()
    const before = coords(result.current.route.points)
    expect(await apply(() => result.current.reverse())).toBe(true)
    expect(routerMatchMock).not.toHaveBeenCalled()
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    expect(result.current.matchOutcome).toMatchObject({ fitted: 0, flags: [] })
  })

  it('is the geometry alone for a profile the engine does not fit', async () => {
    const { result } = await drawThreePoints()
    act(() => result.current.setRouterProfile('RUN_HIKE' as never))
    await apply(() => result.current.reverse())
    expect(routerMatchMock).not.toHaveBeenCalled()
    expect(result.current.matchOutcome).toMatchObject({ fitted: 0 })
  })

  it.each([
    [ErrorCode.ROUTING_UNAVAILABLE, 503],
    [ErrorCode.ROUTING_NO_ROUTE, 400],
    [ErrorCode.UNKNOWN, 500],
  ])('falls back on the geometry on %s, with no error shown', async (code, status) => {
    routerMatchMock.mockRejectedValue(apiError(code, status))
    const { result } = await drawThreePoints()
    const before = coords(result.current.route.points)
    expect(await apply(() => result.current.reverse())).toBe(true)
    expect(coords(result.current.route.points)).toEqual([...before].reverse())
    expect(result.current.error).toBeNull()
    expect(result.current.matchOutcome).toMatchObject({ fitted: 0, flags: [] })
    expect(result.current.canUndo).toBe(true)
  })

  it('leaves the route untouched on a spent plan quota, and opens the dialog', async () => {
    const details = {
      type: 'PLANNER_QUOTA_REACHED',
      scope: 'TEAM',
      limit: 20,
      current: 20,
      resetsOn: '2026-12-01',
      teamName: 'Club',
    } as const
    routerMatchMock.mockRejectedValue(
      new ApiClientError(403, { code: ErrorCode.PLANNER_QUOTA_REACHED, errorDetails: details })
    )
    const { result } = await drawThreePoints({ teamSlug: 'club' })
    const before = coords(result.current.route.points)
    const historyBefore = result.current.canUndo
    expect(await apply(() => result.current.reverse())).toBe(false)
    expect(coords(result.current.route.points)).toEqual(before)
    expect(result.current.quotaRefusal).toMatchObject({ scope: 'TEAM' })
    expect(result.current.matchOutcome).toBeNull()
    expect(result.current.canUndo).toBe(historyBefore)
    expect(result.current.isLoading).toBe(false)
  })

  it("leaves the route untouched on the day's cap, with its message", async () => {
    routerMatchMock.mockRejectedValue(apiError(ErrorCode.ROUTING_DAILY_LIMIT_REACHED, 429))
    const { result } = await drawThreePoints()
    const before = coords(result.current.route.points)
    expect(await apply(() => result.current.outAndBack())).toBe(false)
    expect(coords(result.current.route.points)).toEqual(before)
    expect(result.current.error).toBe('planner.error.dailyLimit')
    expect(result.current.matchOutcome).toBeNull()
  })

  it('is cancellable: an undo abandons the request, nothing changes, no fallback', async () => {
    routerMatchMock.mockImplementation(
      (_body: unknown, _opts: unknown, signal?: AbortSignal) =>
        new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('aborted')))
        })
    )
    const { result } = await drawThreePoints()
    const before = coords(result.current.route.points)
    const history = result.current.canUndo
    let pending!: Promise<boolean>
    act(() => {
      pending = result.current.reverse()
    })
    await waitFor(() => expect(result.current.isLoading).toBe(true))
    // The calculation lock: a second gesture is ignored, and the buttons are off
    expect(result.current.canReverse).toBe(false)
    expect(await apply(() => result.current.outAndBack())).toBe(false)
    expect(routerMatchMock).toHaveBeenCalledTimes(1)
    act(() => result.current.undo())
    await act(async () => {
      expect(await pending).toBe(false)
    })
    expect(result.current.isLoading).toBe(false)
    expect(coords(result.current.route.points)).toEqual(before)
    expect(result.current.canUndo).toBe(history)
    expect(result.current.error).toBeNull()
    expect(result.current.matchOutcome).toBeNull()
  })

  it('does not count a trace made only of imported files in the planner quota', async () => {
    const sources = [
      sourceOf([
        [5.0, 45.0, 100],
        [5.005, 45.002, 100],
        [5.01, 45.0, 100],
      ]),
    ]
    const initialState = serializePlannerState(
      routeFromSources(sources, 0),
      sources,
      RouterProfile.FASTBIKE
    )!
    const { result } = renderHook(() => useRoutePlanner({ initialState }))
    await apply(() => result.current.reverse())
    expect(routerMatchMock).toHaveBeenCalledTimes(1)
    const state = result.current.snapshot().plannerState!
    expect(state.sources.some((source) => source.generated)).toBe(false)
  })
})

describe('useRoutePlanner route points when the end is extended (WEB-385)', () => {
  // Ten legs of 1 km, in a zigzag so that the simplification keeps every vertex
  const WAY_OUT = Array.from({ length: 11 }, (_, i) => [
    5 + i * 0.01254,
    45 + (i % 2) * 0.0015,
    100,
  ])
  const START = { lng: WAY_OUT[0][0], lat: WAY_OUT[0][1] }
  const END = { lng: WAY_OUT[10][0], lat: WAY_OUT[10][1] }
  const stored = {
    id: '0abc',
    geometry: { type: 'Point', coordinates: [WAY_OUT[8][0], WAY_OUT[8][1]] },
    name: 'Eau',
    type: 'WATER',
    origin: 'AUTHOR',
    distance: 8000,
  } as never

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
    // The only road there is: the way back is the way out
    routeMock.mockImplementation(async ({ to }: { to: typeof START }) => ({
      route: { coordinates: to.lng === START.lng ? [...WAY_OUT].reverse() : WAY_OUT },
      ascend: 0,
    }))
  })

  const km = (metres: number) => metres / 1000

  /** 10 km drawn, « Eau » at km 8. */
  async function drawnWithWater() {
    const hook = renderHook(() =>
      useRoutePlanner({ initialWaypoints: [stored], initialWaypointsTotal: 10_000 })
    )
    act(() => hook.result.current.addControlPoint(START, true))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(1))
    act(() => hook.result.current.addControlPoint(END))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(2))
    expect(km(hook.result.current.route.dist)).toBeCloseTo(10, 1)
    expect(km(hook.result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
    routeMock.mockClear()
    return hook
  }

  it('keeps a point of the way out at its distance when coming back to the start', async () => {
    const { result } = await drawnWithWater()
    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    expect(km(result.current.route.dist)).toBeCloseTo(20, 1)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
  })

  it('keeps it too when the way back is drawn with a new last point', async () => {
    const { result } = await drawnWithWater()
    act(() => result.current.addControlPoint(START))
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    expect(km(result.current.route.dist)).toBeCloseTo(20, 1)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
  })

  it('undo and redo carry the trace and the hint together, without a request', async () => {
    const { result } = await drawnWithWater()
    const before = result.current.waypoints
    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.controlPoints).toHaveLength(3))
    const after = result.current.waypoints
    expect(after[0].hint!.total).toBeCloseTo(result.current.route.dist, 6)
    expect(routeMock).toHaveBeenCalledTimes(1)

    act(() => result.current.undo())
    expect(km(result.current.route.dist)).toBeCloseTo(10, 1)
    expect(result.current.waypoints).toBe(before)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)

    act(() => result.current.redo())
    expect(km(result.current.route.dist)).toBeCloseTo(20, 1)
    expect(result.current.waypoints).toBe(after)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
    expect(routeMock).toHaveBeenCalledTimes(1)
  })

  it('keeps the point on the way out when a detour is then taken out both ways (WEB-401)', async () => {
    // A spur of about 5 km between the start and km 2, drawn on the way out and on the way back
    const SPUR = { lng: WAY_OUT[1][0], lat: 45.033 }
    const at = (p: typeof START) => WAY_OUT.findIndex(([lng]) => lng === p.lng)
    const KM2 = { lng: WAY_OUT[2][0], lat: WAY_OUT[2][1] }
    routeMock.mockImplementation(async ({ from, to }: { from: typeof START; to: typeof START }) => {
      const [i, j] = [at(from), at(to)]
      const coordinates =
        from.lat === SPUR.lat || to.lat === SPUR.lat
          ? [
              [from.lng, from.lat, 100],
              [to.lng, to.lat, 100],
            ]
          : i < j
            ? WAY_OUT.slice(i, j + 1)
            : WAY_OUT.slice(j, i + 1).reverse()
      return { route: { coordinates }, ascend: 0 }
    })
    const { result } = renderHook(() =>
      useRoutePlanner({ initialWaypoints: [stored], initialWaypointsTotal: 10_000 })
    )
    const gesture = async (run: () => void, points: number) => {
      act(run)
      await waitFor(() => expect(result.current.controlPoints).toHaveLength(points))
      await waitFor(() => expect(result.current.isLoading).toBe(false))
    }
    const draw = [START, SPUR, KM2, END, KM2, SPUR, START]
    for (const [i, p] of draw.entries()) {
      await gesture(() => result.current.addControlPoint(p, i === 0), i + 1)
    }
    const remove = (i: number) =>
      result.current.removeControlPoint(result.current.controlPoints[i].idx!)
    await gesture(() => remove(1), 6)
    await gesture(() => remove(4), 5)
    expect(km(result.current.route.dist)).toBeCloseTo(20, 1)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
  })

  // WEB-401: a detour changes the length, not where a point before or after it stands
  const SPUR3 = { lng: WAY_OUT[3][0], lat: 45.033 }
  const [KM2, KM4] = [WAY_OUT[2], WAY_OUT[4]].map(([lng, lat]) => ({ lng, lat }))

  /** Draws `draw`, the first point as a straight line, on the only road there is plus spurs. */
  async function drawnAlong(draw: (typeof START)[]) {
    const at = (p: typeof START) => WAY_OUT.findIndex(([lng]) => lng === p.lng)
    routeMock.mockImplementation(async ({ from, to }: { from: typeof START; to: typeof START }) => {
      const [i, j] = [at(from), at(to)]
      const coordinates =
        from.lat === SPUR3.lat || to.lat === SPUR3.lat
          ? [
              [from.lng, from.lat, 100],
              [to.lng, to.lat, 100],
            ]
          : i < j
            ? WAY_OUT.slice(i, j + 1)
            : WAY_OUT.slice(j, i + 1).reverse()
      return { route: { coordinates }, ascend: 0 }
    })
    const hook = renderHook(() => useRoutePlanner())
    for (const [i, p] of draw.entries()) {
      act(() => hook.result.current.addControlPoint(p, i === 0))
      await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(i + 1))
      await waitFor(() => expect(hook.result.current.isLoading).toBe(false))
    }
    return hook
  }

  /** « Eau » at km 8 of the way out, or at km 12: the same place, on the way back. */
  function addWater(hook: Awaited<ReturnType<typeof drawnAlong>>, distance: number) {
    act(() => {
      hook.result.current.addWaypoint(
        { lng: WAY_OUT[8][0], lat: WAY_OUT[8][1], distance },
        { type: 'WATER', name: 'Eau', description: '' }
      )
    })
    expect(km(hook.result.current.placedWaypoints[0].distance!)).toBeCloseTo(km(distance), 1)
  }

  /** A spur of about 5 km inserted between the control points `i` and `i + 1`. */
  async function insertSpur(hook: Awaited<ReturnType<typeof drawnAlong>>, i: number) {
    const points = hook.result.current.controlPoints
    act(() => hook.result.current.insertControlPoint(points[i], SPUR3, points[i + 1]))
    await waitFor(() => expect(hook.result.current.controlPoints).toHaveLength(points.length + 1))
    expect(km(hook.result.current.route.dist)).toBeGreaterThan(25)
    expect(km(hook.result.current.route.dist)).toBeLessThan(26)
  }

  it('keeps a point before a detour added on the way back (WEB-401)', async () => {
    const hook = await drawnAlong([START, END, KM4, KM2, START])
    addWater(hook, 8000)
    await insertSpur(hook, 2)
    expect(km(hook.result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
  })

  it('keeps a point of the way back when a detour is added before it, and undo gives the list back (WEB-401)', async () => {
    const hook = await drawnAlong([START, KM2, KM4, END, START])
    addWater(hook, 12_000)
    const before = hook.result.current.waypoints
    await insertSpur(hook, 1)
    const added = hook.result.current.route.dist - 20_000
    const placed = () => hook.result.current.placedWaypoints[0].distance!
    expect(km(placed())).toBeCloseTo(km(12_000 + added), 1)
    const after = hook.result.current.waypoints

    act(() => hook.result.current.undo())
    expect(hook.result.current.waypoints).toBe(before)
    expect(km(placed())).toBeCloseTo(12, 1)

    act(() => hook.result.current.redo())
    expect(hook.result.current.waypoints).toBe(after)
  })

  /** The saved 10 km route opened again, « Eau » at km 8 with its stored distance and length. */
  function openedWithWater() {
    return renderHook(() =>
      useRoutePlanner({
        initialTrack: WAY_OUT,
        initialWaypoints: [stored],
        initialWaypointsTotal: 10_000,
      })
    )
  }

  it('saves the list with the distance on the way out, and no longer once undone', async () => {
    const { result } = openedWithWater()
    expect(result.current.snapshot().waypoints).toBeUndefined()
    act(() => result.current.returnToStart())
    await waitFor(() => expect(km(result.current.route.dist)).toBeCloseTo(20, 1))
    const sent = result.current.snapshot().waypoints!
    expect(sent).toHaveLength(1)
    expect(sent[0].id).toBe('0abc')
    expect(km(sent[0].distance!)).toBeCloseTo(8, 1)

    act(() => result.current.undo())
    expect(result.current.waypoints[0].hint).toEqual({ distance: 8000, total: 10_000 })
    expect(result.current.snapshot().waypoints).toBeUndefined()
  })

  it('leaves the list alone, and out of the save, when the last point is moved', async () => {
    const { result } = openedWithWater()
    const before = result.current.waypoints
    const [first, last] = result.current.controlPoints
    act(() =>
      result.current.updateControlPoint(
        first,
        { lng: END.lng, lat: END.lat + 0.01 },
        undefined,
        true,
        last.id
      )
    )
    await waitFor(() => expect(result.current.route.points.at(-1)!.lat).toBeCloseTo(45.01, 6))
    expect(result.current.waypoints).toBe(before)
    expect(result.current.snapshot().dirty).toBe(true)
    expect(result.current.snapshot().waypoints).toBeUndefined()
  })

  it('leaves the list alone when the router fails', async () => {
    const { result } = await drawnWithWater()
    const before = result.current.waypoints
    routeMock.mockRejectedValue(new Error('down'))
    act(() => result.current.returnToStart())
    await waitFor(() => expect(result.current.error).not.toBeNull())
    expect(result.current.waypoints).toBe(before)
    expect(km(result.current.route.dist)).toBeCloseTo(10, 1)
    expect(km(result.current.placedWaypoints[0].distance!)).toBeCloseTo(8, 1)
  })
})

describe('useRoutePlanner route points when a detour is added then removed (WEB-401)', () => {
  // A straight road: a recalculated leg is simplified to other vertices than the ones it replaces
  const KM = 1 / 78.63
  const at = (km: number) => ({ lng: 5 + km * KM, lat: 45 })
  const road = (from: number, to: number) => {
    const n = Math.ceil(Math.abs(to - from) * 10)
    return Array.from({ length: n + 1 }, (_, i) => [5 + from + ((to - from) * i) / n, 45, 100])
  }

  beforeEach(() => {
    routeMock.mockReset()
    localStorage.clear()
  })

  it.each([
    { way: 'way out', point: { km: 7.1, at: 7.1 }, spur: { km: 6.2, detour: 8.8, leg: 0 } },
    { way: 'way back', point: { km: 8.7, at: 11.3 }, spur: { km: 0.9, detour: 3.9, leg: 1 } },
  ])('keeps a point of the $way at its place', async ({ point, spur }) => {
    const spurTop = { lng: at(spur.km).lng, lat: 45 + spur.detour / 2 / 111.19 }
    const junction = at(spur.km).lng - 5
    routeMock.mockImplementation(async ({ from, to }: { from: typeof START; to: typeof START }) => {
      const [i, j] = [from.lng - 5, to.lng - 5]
      const coordinates =
        to.lat === spurTop.lat
          ? [...road(i, junction), [to.lng, to.lat, 100]]
          : from.lat === spurTop.lat
            ? [[from.lng, from.lat, 100], ...road(junction, j)]
            : road(i, j)
      return { route: { coordinates }, ascend: 0 }
    })
    const START = at(0)
    const { result } = renderHook(() => useRoutePlanner())
    const gesture = async (run: () => void, points: number) => {
      act(run)
      await waitFor(() => expect(result.current.controlPoints).toHaveLength(points))
      await waitFor(() => expect(result.current.isLoading).toBe(false))
    }
    await gesture(() => result.current.addControlPoint(START, true), 1)
    await gesture(() => result.current.addControlPoint(at(10)), 2)
    await gesture(() => result.current.addControlPoint(START), 3)
    act(() => {
      result.current.addWaypoint(
        { ...at(point.km), distance: point.at * 1000 },
        { type: 'WATER', name: 'Eau', description: '' }
      )
    })
    const shown = () => result.current.placedWaypoints[0].distance! / 1000
    expect(shown()).toBeCloseTo(point.at, 1)

    const ends = result.current.controlPoints
    await gesture(
      () => result.current.insertControlPoint(ends[spur.leg], spurTop, ends[spur.leg + 1]),
      4
    )
    expect(result.current.route.dist / 1000).toBeCloseTo(20 + spur.detour, 0)
    await gesture(
      () => result.current.removeControlPoint(result.current.controlPoints[spur.leg + 1].idx!),
      3
    )
    expect(result.current.route.dist / 1000).toBeCloseTo(20, 1)
    expect(shown()).toBeCloseTo(point.at, 1)
  })
})

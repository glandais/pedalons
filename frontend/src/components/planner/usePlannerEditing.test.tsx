import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { RoutePlannerState } from '@/hooks/useRoutePlanner'
import { computeRoute } from '@/lib/planner'
import { usePlannerEditing } from './usePlannerEditing'

const notificationShow = vi.hoisted(() => vi.fn())
vi.mock('@mantine/notifications', () => ({
  notifications: { show: notificationShow, hide: vi.fn() },
}))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }))

function plannerOf(over: Partial<RoutePlannerState> = {}): RoutePlannerState {
  return {
    route: computeRoute([]),
    controlPoints: [],
    waypoints: [],
    placedWaypoints: [],
    undo: vi.fn(),
    clearRoute: vi.fn(),
    removeWaypoint: vi.fn(),
    addWaypoint: vi.fn(),
    updateWaypoint: vi.fn(),
    moveWaypoint: vi.fn(),
    importGpx: vi.fn(),
    reverse: vi.fn().mockResolvedValue(true),
    outAndBack: vi.fn().mockResolvedValue(true),
    currentMatch: vi.fn().mockReturnValue(null),
    ...over,
  } as unknown as RoutePlannerState
}

describe('usePlannerEditing reverse and out-and-back (WEB-350)', () => {
  beforeEach(() => notificationShow.mockReset())

  it('warns in yellow that one-way streets were not checked, after each gesture', async () => {
    const planner = plannerOf()
    const { result } = renderHook(() => usePlannerEditing(planner))
    await act(() => result.current.handleReverse())
    expect(planner.reverse).toHaveBeenCalledTimes(1)
    expect(notificationShow).toHaveBeenLastCalledWith({
      message: 'planner.reverse.done',
      color: 'yellow',
    })
    await act(() => result.current.handleOutAndBack())
    expect(planner.outAndBack).toHaveBeenCalledTimes(1)
    expect(notificationShow).toHaveBeenLastCalledWith({
      message: 'planner.outAndBack.done',
      color: 'yellow',
    })
  })

  it('says nothing more when the gesture was fitted on the network: the summary tells', async () => {
    const planner = plannerOf({
      currentMatch: vi.fn().mockReturnValue({ flags: [], fitted: 1, kept: 0 }),
    })
    const { result } = renderHook(() => usePlannerEditing(planner))
    await act(() => result.current.handleReverse())
    await act(() => result.current.handleOutAndBack())
    expect(planner.reverse).toHaveBeenCalledTimes(1)
    expect(planner.outAndBack).toHaveBeenCalledTimes(1)
    expect(notificationShow).not.toHaveBeenCalled()
  })

  it('still warns when the engine fitted nothing, the geometry doing the work', async () => {
    const planner = plannerOf({
      currentMatch: vi.fn().mockReturnValue({ flags: [], fitted: 0, kept: 1 }),
    })
    const { result } = renderHook(() => usePlannerEditing(planner))
    await act(() => result.current.handleReverse())
    expect(notificationShow).toHaveBeenLastCalledWith({
      message: 'planner.reverse.done',
      color: 'yellow',
    })
  })

  it('says nothing when the gesture was refused', async () => {
    const planner = plannerOf({
      reverse: vi.fn().mockResolvedValue(false),
      outAndBack: vi.fn().mockResolvedValue(false),
    })
    const { result } = renderHook(() => usePlannerEditing(planner))
    await act(() => result.current.handleReverse())
    await act(() => result.current.handleOutAndBack())
    expect(notificationShow).not.toHaveBeenCalled()
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { MappableRoute } from './RouteMapView'

// The zoom sync as spies, the map as a button that says « loaded »: a climb open from the start
// (`?montee=2`) must wait for the map, and a refetched route must not refit (WEB-339)
const sync = vi.hoisted(() => ({
  focusRange: vi.fn(),
  resetRange: vi.fn(),
  mapRef: { current: { resize: () => {} } },
}))
vi.mock('@/hooks/useMapChartZoomSync', () => ({
  useMapChartZoomSync: () => ({
    mapRef: sync.mapRef,
    chartRef: { current: null },
    mapMoving: { current: false },
    chartMoving: { current: false },
    onMapMoveStart: vi.fn(),
    onMapMoveEnd: vi.fn(),
    onChartMoveStart: vi.fn(),
    onChartMoveComplete: vi.fn(),
    focusRange: sync.focusRange,
    resetRange: sync.resetRange,
  }),
}))
vi.mock('./RouteTrackMap', () => ({
  RouteTrackMap: ({ onLoad }: { onLoad?: () => void }) => (
    <button data-testid="map-load" onClick={onLoad} />
  ),
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('@/hooks/useRouteSurfaceColors', () => ({
  useRouteSurfaceColors: () => ({ surfaceAt: undefined, lineColorAt: undefined }),
}))
vi.mock('./ElevationChart', () => ({ ElevationChart: () => <span /> }))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { RouteMapView } from './RouteMapView'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

function route(): MappableRoute {
  return {
    waypoints: [],
    distance: 20_000,
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: [
            [5, 45, 300, 0],
            [5, 45.18, 300, 20_000],
          ],
        },
      },
    ],
  } as unknown as MappableRoute
}

const FOCUS = { min: 1000, max: 3000, trackIndex: 0 }

async function frame() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
  })
}

function view(r: MappableRoute) {
  return (
    <MantineProvider>
      <RouteMapView route={r} focus={FOCUS} />
    </MantineProvider>
  )
}

describe('RouteMapView focus (WEB-339)', () => {
  it('waits for the map before framing the open climb, then frames it on its track', async () => {
    const { getByTestId } = render(view(route()))
    await frame()
    expect(sync.focusRange).not.toHaveBeenCalled()
    act(() => getByTestId('map-load').click())
    await frame()
    expect(sync.focusRange).toHaveBeenCalledWith(1000, 3000, 0)
  })

  it('does not refit when the route is refetched', async () => {
    const { getByTestId, rerender } = render(view(route()))
    act(() => getByTestId('map-load').click())
    await frame()
    expect(sync.focusRange).toHaveBeenCalledTimes(1)
    rerender(view(route()))
    await frame()
    expect(sync.focusRange).toHaveBeenCalledTimes(1)
  })
})

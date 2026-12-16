import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteDetailDto } from '@/api/dto'

// The zoom sync as spies, the map as a button that says « loaded »: the open climb of a chosen child
// waits for the map, and the zoom is undone only on the same child (WEB-340)
const sync = vi.hoisted(() => ({
  focusRange: vi.fn(),
  resetRange: vi.fn(),
  mapRef: { current: { getMap: () => undefined, fitBounds: () => {} } },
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
vi.mock('../map/PedalonsMap', () => ({
  PedalonsMap: ({ onLoad, children }: { onLoad?: () => void; children?: React.ReactNode }) => (
    <div>
      <button data-testid="map-load" onClick={onLoad} />
      {children}
    </div>
  ),
}))
vi.mock('react-map-gl/maplibre', () => ({
  useMap: () => ({ current: undefined }),
  Source: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Layer: () => null,
  FullscreenControl: () => null,
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('./ElevationChart', () => ({ ElevationChart: () => null }))
vi.mock('./TraceScale', () => ({ TraceScale: () => null }))
vi.mock('../map/TraceLegend', () => ({ TraceLegendControl: () => null }))
vi.mock('../map/HideTrackControl', () => ({ HideTrackControl: () => null }))
vi.mock('../map/WaypointLayer', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../map/WaypointLayer')>()),
  WaypointLayer: () => null,
}))
vi.mock('../map/MapControl', () => ({
  MapControlGroup: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  MapControlButton: () => null,
}))
vi.mock('../map/MapMarkers', () => ({
  StartMarker: () => null,
  EndMarker: () => null,
  HoverMarker: () => null,
  KmMarkersTracesLayer: () => null,
}))
vi.mock('./climbs/ClimbLayer', () => ({ ClimbLayer: () => null }))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

const route = (slug: string): RouteDetailDto =>
  ({
    slug,
    name: slug,
    distance: 20_000,
    elevationGain: 100,
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: Array.from({ length: 21 }, (_, i) => [5, 45 + i * 0.009, 100, i * 1000]),
        },
        climbs: [],
      },
    ],
    waypoints: [],
  }) as unknown as RouteDetailDto
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({ data: { routes: [route('aller'), route('retour')] }, isLoading: false }),
}))

import { RoutesMapView, type ChosenTrace } from './RoutesMapView'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

const ITEMS = [
  { id: 's1', name: 'Aller', routeSlug: 'aller' },
  { id: 's2', name: 'Retour', routeSlug: 'retour' },
]
const REF = { number: 1, trackIndex: 0, climb: { startDistance: 1000, endDistance: 3000 } }
const FOCUS = { min: 700, max: 3300, trackIndex: 0 }

const chosen = (itemId: string, focus: ChosenTrace['focus']): ChosenTrace => ({
  itemId,
  colorBy: 'grade',
  focus,
  climbLayer: {
    refs: [REF],
    visible: false,
    open: focus ? 1 : null,
    onOpen: vi.fn(),
    onToggle: vi.fn(),
  } as unknown as ChosenTrace['climbLayer'],
})

const view = (c: ChosenTrace) => (
  <MantineProvider>
    <RoutesMapView items={ITEMS} teamSlug="np" chosen={c} />
  </MantineProvider>
)

async function frame() {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
  })
}

describe('RoutesMapView climb focus (WEB-340)', () => {
  it('waits for the map before framing the open climb, on its track', async () => {
    const { getByTestId } = render(view(chosen('s1', FOCUS)))
    await frame()
    expect(sync.focusRange).not.toHaveBeenCalled()
    act(() => getByTestId('map-load').click())
    await frame()
    expect(sync.focusRange).toHaveBeenCalledWith(700, 3300, 0)
  })

  it('zooms back out when the focus falls on the same child', async () => {
    const { getByTestId, rerender } = render(view(chosen('s1', FOCUS)))
    act(() => getByTestId('map-load').click())
    await frame()
    rerender(view(chosen('s1', null)))
    await frame()
    expect(sync.resetRange).toHaveBeenCalledTimes(1)
  })

  it('does not zoom out when the child changes: the framing redoes the camera', async () => {
    const { getByTestId, rerender } = render(view(chosen('s1', FOCUS)))
    act(() => getByTestId('map-load').click())
    await frame()
    rerender(view(chosen('s2', null)))
    await frame()
    expect(sync.resetRange).not.toHaveBeenCalled()
  })
})

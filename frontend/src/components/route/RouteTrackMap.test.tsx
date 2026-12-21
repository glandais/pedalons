import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { LineColorAt } from '../map/mapUtils'
import { MAP_PALETTE } from '@/lib/mapColors.generated'
import { slopeColor } from '@/lib/mapPalette'
import { climbRefs } from '@/lib/climbSections'
import type { MappableRoute } from './RouteMapView'

// The map and its layers as plain DOM: what matters here is which markers the track carries.
const seen = vi.hoisted(() => ({
  layers: [] as { id: string; paint?: Record<string, unknown> }[],
  sources: [] as { id: string; data: GeoJSON.FeatureCollection }[],
  dark: false,
  kmCoords: [] as number[][],
}))
vi.mock('react-map-gl/maplibre', () => ({
  Source: ({
    id,
    data,
    children,
  }: {
    id: string
    data: GeoJSON.FeatureCollection
    children?: React.ReactNode
  }) => {
    seen.sources.push({ id, data })
    return <>{children}</>
  },
  Layer: (props: { id: string; paint?: Record<string, unknown> }) => {
    seen.layers.push(props)
    return null
  },
  Marker: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('../map/PedalonsMap', () => ({
  PedalonsMap: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: seen.dark }) }))
vi.mock('../map/HideTrackControl', () => ({ HideTrackControl: () => null }))
vi.mock('../map/WaypointLayer', () => ({ WAYPOINT_HIT_LAYER: 'hit', WaypointLayer: () => null }))
vi.mock('../map/MapMarkers', () => ({
  StartMarker: () => null,
  EndMarker: () => null,
  HoverMarker: () => null,
  KmMarkersLayer: ({ coords }: { coords: number[][] }) => {
    seen.kmCoords = coords
    return <span data-testid="km-markers" />
  },
}))

import { RouteTrackMap } from './RouteTrackMap'

const ROUTE = {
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
      climbs: [],
    },
  ],
} as unknown as MappableRoute

function show(props: Partial<Parameters<typeof RouteTrackMap>[0]> = {}) {
  return render(
    <MantineProvider>
      <RouteTrackMap
        route={ROUTE}
        mapRef={{ current: null }}
        hoveredPointIndex={-1}
        onHoverPoint={() => {}}
        {...props}
      />
    </MantineProvider>
  )
}

describe('RouteTrackMap — the climbs (WEB-339)', () => {
  afterEach(() => {
    cleanup()
    seen.layers.length = 0
    seen.sources.length = 0
  })

  const climb = {
    startDistance: 5_000,
    endDistance: 12_000,
    elevationGain: 400,
    averageGradient: 6,
    maxGradient: 9,
    category: 'CAT2',
    parts: [],
  }
  const WITH_CLIMBS = {
    ...ROUTE,
    tracks: [
      {
        line: {
          type: 'LineString',
          coordinates: [
            [5, 45, 300, 0],
            [5, 45.05, 400, 5_000],
            [5, 45.1, 700, 12_000],
            [5, 45.18, 300, 20_000],
          ],
        },
        climbs: [climb],
      },
    ],
  } as unknown as MappableRoute
  const refs = climbRefs(WITH_CLIMBS.tracks)
  const layer = (visible: boolean, open: number | null = null) => ({
    refs,
    visible,
    open,
    onOpen: () => {},
  })
  const climbSource = () => seen.sources.find((s) => s.id === 'route-climbs')

  it('draws nothing of the climbs without the prop', () => {
    show({ route: WITH_CLIMBS })
    expect(climbSource()).toBeUndefined()
  })

  it('draws every climb once the layer is on, under the line, with a badge at its summit', () => {
    show({ route: WITH_CLIMBS, climbLayer: layer(true) })
    const features = climbSource()!.data.features
    expect(features).toHaveLength(1)
    expect(features[0].properties).toEqual({ number: 1, selected: false })
    expect(screen.getByTestId('route-climb-badge').textContent).toBe('Cat. 2')
    const ids = seen.layers.map((l) => l.id)
    expect(ids).toContain('route-climbs-selected')
    for (const id of ['route-climbs', 'route-climbs-selected']) {
      expect(seen.layers.find((l) => l.id === id)).toMatchObject({ beforeId: 'route-line-casing' })
    }
    expect(seen.layers.find((l) => l.id === 'route-climbs')!.paint?.['line-color']).toBe(
      MAP_PALETTE.light.roles.climb
    )
    expect(seen.layers.find((l) => l.id === 'route-climbs-selected')!.paint?.['line-color']).toBe(
      MAP_PALETTE.light.roles.climbSelected
    )
  })

  it('draws no halo with the layer off, but the open climb all the same, selected', () => {
    show({ route: WITH_CLIMBS, climbLayer: layer(false) })
    expect(climbSource()!.data.features).toHaveLength(0)
    expect(screen.queryByTestId('route-climb-badge')).toBeNull()
    cleanup()
    seen.sources.length = 0
    show({ route: WITH_CLIMBS, climbLayer: layer(false, 1) })
    expect(climbSource()!.data.features[0].properties).toEqual({ number: 1, selected: true })
    expect(screen.getByTestId('route-climb-badge')).toBeTruthy()
  })

  it('opens the climb from its badge', () => {
    const onOpen = vi.fn()
    show({ route: WITH_CLIMBS, climbLayer: { ...layer(true), onOpen } })
    fireEvent.click(screen.getByLabelText('Voir le détail : Montée 1'))
    expect(onOpen).toHaveBeenCalledWith(1)
  })
})

describe('RouteTrackMap', () => {
  afterEach(() => {
    cleanup()
    seen.layers.length = 0
    seen.sources.length = 0
    seen.dark = false
  })

  it('draws a solid casing under the line, both opaque (ledger BRAND-12)', () => {
    show()
    const ids = seen.layers.map((l) => l.id)
    expect(ids.indexOf('route-line-casing')).toBeGreaterThanOrEqual(0)
    expect(ids.indexOf('route-line-casing')).toBeLessThan(ids.indexOf('route-line'))
    const line = seen.layers.find((l) => l.id === 'route-line')!
    expect(line.paint?.['line-opacity']).toBe(1)
    expect(line.paint?.['line-color']).toEqual(['get', 'color'])
  })

  it('measures the km markers of the second track of a GPX after the first (WEB-81)', () => {
    const track = ROUTE.tracks[0]
    show({ kmMarkers: true, route: { ...ROUTE, distance: 40_000, tracks: [track, track] } })
    expect(seen.kmCoords.map((point) => point[3])).toEqual([0, 20_000, 20_000, 40_000])
  })

  it('changes palette with the basemap, the theme left alone', () => {
    show()
    const light = seen.layers.find((l) => l.id === 'route-line-casing')!.paint?.['line-color']
    expect(light).toBe(MAP_PALETTE.light.casing)
    const grade = seen.sources[0].data.features[0].properties?.color
    expect(grade).toBe(slopeColor(MAP_PALETTE.light, 0))
    cleanup()
    seen.layers.length = 0
    seen.sources.length = 0
    seen.dark = true
    show()
    expect(seen.layers.find((l) => l.id === 'route-line-casing')!.paint?.['line-color']).toBe(
      MAP_PALETTE.dark.casing
    )
    expect(seen.sources[0].data.features[0].properties?.color).toBe(slopeColor(MAP_PALETTE.dark, 0))
  })

  it('draws the segments the colour function marks dashed on a layer of their own', () => {
    const colorAt: LineColorAt = () => '#abcdef'
    colorAt.dashedAt = (_, i) => i === 0
    show({ lineColorAt: colorAt })
    expect(seen.layers.map((l) => l.id)).toContain('route-line-dashed')
    expect(seen.sources[0].data.features[0].properties?.dashed).toBe(true)
  })

  it('keeps the dashed layer mounted (stack order) but marks no feature dashed without dashedAt', () => {
    show()
    expect(seen.layers.map((l) => l.id)).toContain('route-line-dashed')
    expect(seen.sources[0].data.features.some((f) => f.properties?.dashed === true)).toBe(false)
  })

  it('shows the km markers by default', () => {
    show()
    expect(screen.getByTestId('km-markers')).toBeTruthy()
  })

  it('hides the km markers when asked, drawing the caller overlays (WEB-116)', () => {
    show({ kmMarkers: false, overlays: <span data-testid="overlay" /> })
    expect(screen.queryByTestId('km-markers')).toBeNull()
    expect(screen.getByTestId('overlay')).toBeTruthy()
  })

  // docs/LEDGER_*.md WEB-157: the bottom line rises above an overlay laid over the map
  it('lifts both bottom corners by the inset it is given, on the map wrapper', () => {
    const { container } = show({ bottomInset: 'clamp(110px, 38%, 200px)' })
    const wrapper = container.querySelector<HTMLElement>('[style*="--map-inset"]')
    expect(wrapper?.style.getPropertyValue('--map-inset-bottom-left')).toBe(
      'clamp(110px, 38%, 200px)'
    )
    expect(wrapper?.style.getPropertyValue('--map-inset-bottom-right')).toBe(
      'clamp(110px, 38%, 200px)'
    )
  })

  it('sets no inset without one', () => {
    const { container } = show()
    expect(container.querySelector('[style*="--map-inset"]')).toBeNull()
  })
})

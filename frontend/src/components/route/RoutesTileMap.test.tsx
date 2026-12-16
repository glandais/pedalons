import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { paths } from '@/config/paths'
import { MAP_PALETTE } from '@/lib/mapColors.generated'

const seen = vi.hoisted(() => ({
  layers: [] as Record<string, unknown>[],
  sources: [] as Record<string, unknown>[],
  map: {} as Record<string, unknown>,
  dark: false,
}))

vi.mock('react-map-gl/maplibre', () => ({
  Source: ({ children, ...props }: { children?: React.ReactNode }) => {
    seen.sources.push(props)
    return <>{children}</>
  },
  Layer: (props: Record<string, unknown>) => {
    seen.layers.push(props)
    return null
  },
  Popup: ({ children }: { children?: React.ReactNode }) => <div role="dialog">{children}</div>,
}))
vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: seen.dark }) }))
vi.mock('@/hooks/useUnits', () => ({ useUnits: () => ({ distance: String, elevation: String }) }))
vi.mock('@/hooks/useResponsive', () => ({ useMapHeight: () => 400 }))
vi.mock('@/hooks/useDefaultMapView', () => ({
  useDefaultMapView: () => ({ longitude: 5, latitude: 45, zoom: 6 }),
}))
vi.mock('@/hooks/useMapViewParam', () => ({
  useMapViewParam: () => ({ initialView: undefined, onMoveEnd: () => undefined }),
}))
vi.mock('@/hooks/useResolvedColorScheme', () => ({ useResolvedColorScheme: () => 'light' }))
vi.mock('../map/PedalonsMap', () => ({
  PedalonsMap: ({ children, ...props }: { children?: React.ReactNode }) => {
    seen.map = props
    return <div data-testid="map">{children}</div>
  },
}))
vi.mock('../map/MapSearchControl', () => ({ MapSearchControl: () => null }))
vi.mock('../map/LocateControl', () => ({ LocateControl: () => null }))

import type { RoutesMapMode } from '@/hooks/filters/routesMapFilters'
import { RoutesTileMap } from './RoutesTileMap'

const layerOf = (id: string) => seen.layers.find((l) => l.id === id)
const paintOf = (id: string) => layerOf(id)?.paint as Record<string, unknown>

const onModeChange = vi.fn()

const view = (mode?: RoutesMapMode) => (
  <MantineProvider>
    <RoutesTileMap
      tilesUrl="/t/{z}/{x}/{y}.mvt"
      bounds={{ minLon: 4, minLat: 44, maxLon: 6, maxLat: 46 }}
      boundsPending={false}
      heat={
        mode && { tilesUrl: '/h/{z}/{x}/{y}.mvt', teamSlug: 'les-vagabonds', mode, onModeChange }
      }
    />
  </MantineProvider>
)

const show = (mode?: RoutesMapMode) => render(view(mode))

/** What MapLibre hands `onClick` for a feature of the tile under the pointer. */
const clickOn = (properties: Record<string, unknown>) =>
  act(() =>
    (seen.map.onClick as (e: unknown) => void)({
      features: [{ properties }],
      lngLat: { lng: 5, lat: 45 },
    })
  )

afterEach(() => {
  cleanup()
  seen.layers.length = 0
  seen.sources.length = 0
  onModeChange.mockClear()
  seen.dark = false
})

describe('RoutesTileMap (BRAND-12)', () => {
  it('draws the mass in an opaque colour on a casing, the hovered route over it', () => {
    show()
    const ids = seen.layers.map((l) => String(l.id))
    expect(ids.indexOf('routes-lines-casing')).toBeLessThan(ids.indexOf('routes-lines'))
    expect(ids.indexOf('routes-lines')).toBeLessThan(ids.indexOf('routes-hover-casing'))
    expect(ids.indexOf('routes-hover-casing')).toBeLessThan(ids.indexOf('routes-hover'))
    expect(paintOf('routes-lines')).toMatchObject({
      'line-color': MAP_PALETTE.light.roles.trackMass,
      'line-opacity': 1,
    })
    expect(paintOf('routes-hover')['line-color']).toBe(MAP_PALETTE.light.roles.trackHover)
    expect(paintOf('routes-lines-casing')['line-color']).toBe(MAP_PALETTE.light.casing)
  })

  it('takes the colours of the tone of the basemap', () => {
    seen.dark = true
    show()
    expect(paintOf('routes-lines')['line-color']).toBe(MAP_PALETTE.dark.roles.trackMass)
  })
})

describe('RoutesTileMap, heat map (API-216)', () => {
  it('offers no switch and no legend without `heat`', () => {
    show()
    expect(screen.queryByTestId('routes-map-mode')).toBeNull()
    expect(screen.queryByTestId('routes-heat-legend')).toBeNull()
    expect(seen.sources.map((s) => s.id)).toEqual(['routes-tiles'])
  })

  it('draws the plain traces until the heat is asked for', () => {
    show('traces')
    expect(screen.getByRole('radio', { name: 'Tracés' })).toBeChecked()
    expect(screen.queryByTestId('routes-heat-legend')).toBeNull()
    expect(seen.sources.at(-1)).toMatchObject({ id: 'routes-tiles', tiles: ['/t/{z}/{x}/{y}.mvt'] })
    fireEvent.click(screen.getByRole('radio', { name: 'Chaleur' }))
    expect(onModeChange).toHaveBeenCalledWith('heat')
  })

  it('keeps the map mounted when the right to the heat map arrives late', () => {
    const { rerender } = show()
    const before = screen.getByTestId('map')
    rerender(view('traces'))
    expect(screen.getByTestId('routes-map-mode')).toBeInTheDocument()
    expect(screen.getByTestId('map')).toBe(before)
  })

  it('reads the heat tile alone, coloured and widened by `rides`, opaque, the most ridden on top', () => {
    show('heat')
    expect(new Set(seen.sources.map((s) => s.id))).toEqual(new Set(['routes-heat-tiles']))
    expect(seen.sources[0].tiles).toEqual(['/h/{z}/{x}/{y}.mvt'])
    for (const layer of seen.layers) expect(layer['source-layer']).toBe('heat')

    const paint = paintOf('routes-heat-lines')
    expect(paint['line-opacity']).toBe(1)
    expect(paint['line-color']).toEqual([
      'interpolate',
      ['linear'],
      ['get', 'rides'],
      ...MAP_PALETTE.light.heat.flatMap((s) => [s.rides, s.color]),
    ])
    expect(JSON.stringify(paint['line-width'])).toContain('["get","rides"]')
    expect(layerOf('routes-heat-lines')?.layout).toMatchObject({
      'line-sort-key': ['get', 'rides'],
    })
    expect(paintOf('routes-heat-lines-casing')['line-color']).toBe(MAP_PALETTE.light.casing)
    // The wide transparent copy is what a click lands on: same order as what the eye sees.
    expect(seen.map.interactiveLayerIds).toEqual(['routes-heat-hit'])
    expect(layerOf('routes-heat-hit')?.layout).toEqual({ 'line-sort-key': ['get', 'rides'] })
  })

  it('hovers in the cursor colour, which no stop of the ramp comes near', () => {
    show('heat')
    expect(paintOf('routes-heat-hover')['line-color']).toBe(MAP_PALETTE.light.roles.cursor)
  })

  it('takes the ramp of a dark basemap', () => {
    seen.dark = true
    show('heat')
    expect(paintOf('routes-heat-lines')['line-color']).toContain(MAP_PALETTE.dark.heat[0].color)
  })

  it('explains the ramp, and that a route nothing rode is not there', () => {
    show('heat')
    const legend = screen.getByRole('group', { name: 'Sorties et voyages par parcours' })
    for (const tick of ['1', '2', '5', '10', '20+']) expect(legend).toHaveTextContent(tick)
    expect(legend).toHaveTextContent('Seuls les parcours déjà roulés apparaissent.')
  })

  it('names the clicked route, linked within the team of the page, with its count', () => {
    show('heat')
    clickOn({ slug: 'col-du-rousset', name: 'Col du Rousset', rides: 3 })
    const popup = screen.getByRole('dialog')
    expect(screen.getByRole('link', { name: 'Col du Rousset' })).toHaveAttribute(
      'href',
      paths.route('les-vagabonds', 'col-du-rousset')
    )
    expect(popup).toHaveTextContent('3 sorties et voyages')
  })

  it('closes the popup when the mode changes: the route may not be in the other tiles', () => {
    const { rerender } = show('heat')
    clickOn({ slug: 'a', name: 'A', rides: 1 })
    expect(screen.getByRole('dialog')).toHaveTextContent('1 sortie ou voyage')
    rerender(view('traces'))
    expect(screen.queryByRole('dialog')).toBeNull()
    rerender(view('heat'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})

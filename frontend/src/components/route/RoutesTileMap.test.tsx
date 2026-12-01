import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MAP_PALETTE } from '@/lib/mapColors.generated'

const seen = vi.hoisted(() => ({ layers: [] as Record<string, unknown>[], dark: false }))

vi.mock('react-map-gl/maplibre', () => ({
  Source: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Layer: (props: Record<string, unknown>) => {
    seen.layers.push(props)
    return null
  },
  Popup: () => null,
}))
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
  PedalonsMap: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}))
vi.mock('../map/MapSearchControl', () => ({ MapSearchControl: () => null }))
vi.mock('../map/LocateControl', () => ({ LocateControl: () => null }))

import { RoutesTileMap } from './RoutesTileMap'

const paintOf = (id: string) =>
  seen.layers.find((l) => l.id === id)?.paint as Record<string, unknown>

function show() {
  render(
    <MantineProvider>
      <RoutesTileMap
        tilesUrl="/t/{z}/{x}/{y}.mvt"
        bounds={{ minLon: 4, minLat: 44, maxLon: 6, maxLat: 46 }}
        boundsPending={false}
      />
    </MantineProvider>
  )
}

afterEach(() => {
  cleanup()
  seen.layers.length = 0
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

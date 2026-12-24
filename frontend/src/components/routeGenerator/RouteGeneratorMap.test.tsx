import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { GeneratedRouteDto } from '@/api/dto'

const seen = vi.hoisted(() => ({
  moved: [] as string[],
  fitted: [] as unknown[],
  /** The map's own late start: MapLibre hands its instance over some renders after the first. */
  start: undefined as (() => void) | undefined,
}))

vi.mock('react-map-gl/maplibre', () => ({
  Source: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  Layer: () => null,
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('@/hooks/useDefaultMapView', () => ({ useDefaultMapView: () => undefined }))
vi.mock('@/hooks/useResolvedColorScheme', () => ({ useResolvedColorScheme: () => 'light' }))
vi.mock('../map/MapSearchControl', () => ({ MapSearchControl: () => null }))
vi.mock('../map/MapMarkers', () => ({ StartMarker: () => null, EndMarker: () => null }))
vi.mock('../map/PedalonsMap', async () => {
  const { forwardRef, useImperativeHandle, useState } = await import('react')
  return {
    PedalonsMap: forwardRef(({ children }: { children?: React.ReactNode }, ref) => {
      const [started, setStarted] = useState(false)
      seen.start = () => setStarted(true)
      useImperativeHandle(
        ref,
        () =>
          started
            ? {
                getMap: () => ({
                  getLayer: () => true,
                  getLayersOrder: () => [] as string[],
                  moveLayer: (id: string) => seen.moved.push(id),
                  on: () => undefined,
                  off: () => undefined,
                }),
                fitBounds: (bounds: unknown) => seen.fitted.push(bounds),
                getBounds: () => ({ contains: () => true }),
              }
            : null,
        [started]
      )
      return <div>{children}</div>
    }),
  }
})
vi.mock('@/lib/polyline', () => ({
  decode2: () => [
    [5, 45],
    [6, 46],
  ],
}))

import { RouteGeneratorMap } from './RouteGeneratorMap'

const loop = (minLon: number, maxLon: number) =>
  ({
    polyline: 'x',
    bounds: { minLon, minLat: 45, maxLon, maxLat: 46 },
  }) as unknown as GeneratedRouteDto

afterEach(() => {
  cleanup()
  seen.moved = []
  seen.fitted = []
})

it('frames loops already there when the map starts, and raises the chosen one', () => {
  const noop = () => {}
  render(
    <MantineProvider>
      <RouteGeneratorMap
        start={{ lat: 45, lng: 5 }}
        candidates={[loop(5, 6), loop(4, 5)]}
        selected={0}
        hovered={null}
        clickMode={null}
        onPick={noop}
        onCancelClickMode={noop}
        onSelect={noop}
        height="260px"
      />
    </MantineProvider>
  )
  expect(seen.fitted).toEqual([])

  act(() => seen.start?.())

  expect(seen.fitted).toEqual([
    [
      [4, 45],
      [6, 46],
    ],
  ])
  expect(seen.moved).toEqual(['gen-line-0-casing', 'gen-line-0', 'gen-arrows-0', 'gen-hit-0'])
})

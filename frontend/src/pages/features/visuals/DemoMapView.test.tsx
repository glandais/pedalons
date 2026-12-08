import type { ReactNode } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { MantineProvider } from '@mantine/core'
import { cleanup, render, screen } from '@testing-library/react'
import { MAP_PALETTE, MAP_STROKE } from '@/lib/mapColors.generated'
import { multiTrackStroke } from '@/lib/mapPalette'
import { rampColors } from '@/lib/traceLegend'
import { DEMO_START } from './demoMapData'

vi.mock('react-map-gl/maplibre', () => ({
  default: (p: { interactive?: boolean; attributionControl?: boolean; children?: ReactNode }) => (
    <div
      data-testid="map"
      data-interactive={String(p.interactive)}
      data-attribution-control={String(p.attributionControl)}
    >
      {p.children}
    </div>
  ),
  Source: ({
    id,
    data,
    attribution,
    children,
  }: {
    id: string
    data?: unknown
    attribution?: string
    children?: ReactNode
  }) => (
    <div data-source={id} data-data={JSON.stringify(data)} data-attribution={attribution}>
      {children}
    </div>
  ),
  Layer: ({ id, paint }: { id: string; paint?: unknown }) => (
    <div data-layer={id} data-paint={JSON.stringify(paint ?? {})} />
  ),
  AttributionControl: ({ compact }: { compact?: boolean }) => (
    <div data-testid="attribution" data-compact={String(compact)} />
  ),
  Marker: ({ longitude, latitude }: { longitude: number; latitude: number }) => (
    <div data-testid="marker" data-lnglat={`${longitude},${latitude}`} />
  ),
  useMap: () => ({ current: undefined }),
}))
vi.mock('@/components/weather/WeatherCheckpointMarkers', () => ({
  WeatherCheckpointMarkers: ({ leg }: { leg: { checkpoints: unknown[] } }) => (
    <div data-testid="checkpoints" data-count={leg.checkpoints.length} />
  ),
}))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))
vi.mock('maplibre-gl', () => ({}))
vi.mock('@/components/map/setupMaplibreWorker', () => ({}))
vi.mock('@/components/map/MapImages', () => ({ MapImages: () => null }))

import { DemoMapView } from './DemoMapView'

afterEach(cleanup)

const layers = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>('[data-layer]'))
const paint = (container: HTMLElement, id: string) =>
  JSON.parse(container.querySelector<HTMLElement>(`[data-layer="${id}"]`)!.dataset.paint!)

describe('DemoMapView', () => {
  it('draws the two proposals like the generator, the selected one on top', () => {
    const { container } = render(
      <MantineProvider>
        <DemoMapView scene="generator" styleUrl="x" dark={false} />
      </MantineProvider>
    )
    expect(layers(container).map((l) => l.dataset.layer)).toEqual([
      'gen-line-1-casing',
      'gen-line-1',
      'gen-line-0-casing',
      'gen-line-0',
      'gen-arrows-0',
    ])
    expect(paint(container, 'gen-line-0')).toMatchObject({
      'line-color': multiTrackStroke(MAP_PALETTE.light, 0).color,
      'line-width': MAP_STROKE.trackSelected.width,
      'line-opacity': 1,
    })
    expect(paint(container, 'gen-line-1')).toMatchObject({
      'line-color': multiTrackStroke(MAP_PALETTE.light, 1).color,
      'line-width': MAP_STROKE.track.width,
      'line-opacity': 1,
    })
    expect(paint(container, 'gen-line-1-casing')['line-color']).toBe(MAP_PALETTE.light.casing)
    const markers = screen.getAllByTestId('marker')
    expect(markers).toHaveLength(1)
    expect(markers[0]).toHaveAttribute('data-lnglat', `${DEMO_START[0]},${DEMO_START[1]}`)
    expect(screen.getByTestId('map')).toHaveAttribute('data-interactive', 'false')
    expect(screen.getByTestId('map')).toHaveAttribute('data-attribution-control', 'false')
    expect(screen.getByTestId('attribution')).toHaveAttribute('data-compact', 'false')
  })

  it("draws the group's route by its slope with its two ends, in the tone of its own map", () => {
    const { container } = render(
      <MantineProvider>
        <DemoMapView scene="group" styleUrl="x" dark />
      </MantineProvider>
    )
    expect(paint(container, 'group-line')['line-color']).toEqual(['get', 'color'])
    const data = JSON.parse(
      container.querySelector<HTMLElement>('[data-source="group-segments"]')!.dataset.data!
    )
    const drawn: string[] = data.features.map(
      (f: { properties: { color: string } }) => f.properties.color
    )
    // Climbs and descents alike, the altitude known everywhere
    expect(new Set(drawn).size).toBeGreaterThan(10)
    expect(drawn).not.toContain(MAP_PALETTE.dark.slope.neutral)
    expect(paint(container, 'group-line-casing')['line-color']).toBe(MAP_PALETTE.dark.casing)
    expect(screen.getAllByTestId('marker')).toHaveLength(2)
  })

  it('colours the weather route on the continuous ramp of the wind, with the forecast credit and the badges', () => {
    const { container } = render(
      <MantineProvider>
        <DemoMapView scene="weather" styleUrl="x" dark={false} />
      </MantineProvider>
    )
    expect(layers(container).map((l) => l.dataset.layer)).toEqual([
      'route-line-casing',
      'route-line',
      'route-line-credit',
      'route-direction-arrows',
    ])
    expect(paint(container, 'route-line')).toEqual({
      'line-color': ['get', 'color'],
      'line-width': MAP_STROKE.track.width,
      'line-opacity': 1,
    })
    expect(screen.getByTestId('checkpoints')).toHaveAttribute('data-count', '6')
    const data = JSON.parse(
      container.querySelector<HTMLElement>('[data-source="route-segments"]')!.dataset.data!
    )
    const drawn: string[] = data.features.map(
      (f: { properties: { color: string } }) => f.properties.color
    )
    const ramp = rampColors('wind', MAP_PALETTE.light)
    // More shades than the three categories, all of the legend's ramp, the wind known everywhere
    expect(new Set(drawn).size).toBeGreaterThan(3)
    expect(drawn.filter((color) => !ramp.includes(color))).toEqual([])
    expect(
      container.querySelector<HTMLElement>('[data-source="route-line-credit"]')!.dataset.attribution
    ).toContain('Open-Meteo.com')
  })
})

import type { ReactNode } from 'react'
import { describe, it, expect, vi, afterEach } from 'vitest'
import { MantineProvider, createTheme, useMantineTheme } from '@mantine/core'
import { cleanup, render, screen } from '@testing-library/react'
import { routeColor } from '@/lib/routeColors'
import { relativeWindStrokeColors } from '@/lib/weatherOnRoute'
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
vi.mock('maplibre-gl', () => ({}))
vi.mock('@/components/map/setupMaplibreWorker', () => ({}))
vi.mock('@/components/map/MapImages', () => ({ MapImages: () => null }))

import { DemoMapView } from './DemoMapView'

function ThemeProbe({ onTheme }: { onTheme: (t: ReturnType<typeof useMantineTheme>) => void }) {
  onTheme(useMantineTheme())
  return null
}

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
      'gen-line-1',
      'gen-casing-0',
      'gen-line-0',
      'gen-arrows-0',
    ])
    expect(paint(container, 'gen-line-0')).toMatchObject({
      'line-color': routeColor(0),
      'line-width': 5,
    })
    expect(paint(container, 'gen-line-1')).toMatchObject({
      'line-color': routeColor(1),
      'line-width': 3,
      'line-opacity': 0.75,
    })
    const markers = screen.getAllByTestId('marker')
    expect(markers).toHaveLength(1)
    expect(markers[0]).toHaveAttribute('data-lnglat', `${DEMO_START[0]},${DEMO_START[1]}`)
    expect(screen.getByTestId('map')).toHaveAttribute('data-interactive', 'false')
    expect(screen.getByTestId('map')).toHaveAttribute('data-attribution-control', 'false')
    expect(screen.getByTestId('attribution')).toHaveAttribute('data-compact', 'false')
  })

  it("draws the group's route with its two ends", () => {
    const { container } = render(
      <MantineProvider>
        <DemoMapView scene="group" styleUrl="x" dark />
      </MantineProvider>
    )
    expect(paint(container, 'group-line')['line-color']).toBe(routeColor(0))
    expect(screen.getAllByTestId('marker')).toHaveLength(2)
  })

  it('colours the weather route by relative wind, with the forecast credit and the badges', () => {
    const theme = createTheme({})
    const { container } = render(
      <MantineProvider theme={theme}>
        <DemoMapView scene="weather" styleUrl="x" dark={false} />
      </MantineProvider>
    )
    expect(layers(container).map((l) => l.dataset.layer)).toEqual([
      'route-line',
      'route-line-credit',
      'route-direction-arrows',
    ])
    expect(paint(container, 'route-line')).toEqual({
      'line-color': ['get', 'color'],
      'line-width': 8,
      'line-opacity': 0.8,
    })
    expect(screen.getByTestId('checkpoints')).toHaveAttribute('data-count', '6')
    const data = JSON.parse(
      container.querySelector<HTMLElement>('[data-source="route-segments"]')!.dataset.data!
    )
    const colors = relativeWindStrokeColors(
      // the provider's resolved theme, as the scene reads it
      (() => {
        let resolved: Parameters<typeof relativeWindStrokeColors>[0] | undefined
        render(
          <MantineProvider theme={theme}>
            <ThemeProbe onTheme={(t) => (resolved = t)} />
          </MantineProvider>
        )
        return resolved!
      })()
    )
    expect(data.features.map((f: { properties: { color: string } }) => f.properties.color)).toEqual(
      ['CROSS', 'HEAD', 'CROSS', 'TAIL', 'TAIL'].map((w) => colors[w as keyof typeof colors])
    )
    expect(
      container.querySelector<HTMLElement>('[data-source="route-line-credit"]')!.dataset.attribution
    ).toContain('Open-Meteo.com')
  })
})

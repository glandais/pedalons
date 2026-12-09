import { Children, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'

const seen = vi.hoisted(() => ({ layers: [] as { id: string; source?: string }[] }))
vi.mock('react-map-gl/maplibre', () => ({
  default: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  // As react-map-gl does it: `source` goes to the direct children, and to them only
  Source: ({ id, children }: { id: string; children?: ReactNode }) =>
    Children.map(children, (child) =>
      isValidElement(child)
        ? cloneElement(child as ReactElement<{ source?: string }>, { source: id })
        : child
    ),
  Layer: (props: { id: string; source?: string }) => {
    seen.layers.push(props)
    return null
  },
}))
vi.mock('maplibre-gl', () => ({}))
vi.mock('@/components/map/setupMaplibreWorker', () => ({}))
vi.mock('@/components/map/MapImages', () => ({ MapImages: () => null }))
vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ style: {}, darkBasemap: false }) }))
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key }),
}))

import { RoutePlannerMiniMap } from './RoutePlannerMiniMap'

describe('RoutePlannerMiniMap', () => {
  afterEach(cleanup)

  it('gives every layer of the trace its source: MapLibre refuses one without (WEB-296)', () => {
    render(
      <MantineProvider>
        <RoutePlannerMiniMap
          center={{ lng: 5, lat: 45 }}
          routeGeoJson={{
            type: 'LineString',
            coordinates: [
              [5, 45],
              [5.1, 45],
            ],
          }}
        />
      </MantineProvider>
    )
    const sources = Object.fromEntries(seen.layers.map((l) => [l.id, l.source]))
    expect(sources).toEqual({
      'mini-route-line-casing': 'mini-route',
      'mini-route-line': 'mini-route',
      'mini-route-arrows': 'mini-route',
    })
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter } from 'react-router-dom'
import type { RouteDetailDto } from '@/api/dto'
import { stubOnScreen } from '@/test/onScreen'
import { plain, weatherLeg } from '@/test/weatherFixtures'
import type { LineModeOption } from '@/components/route/ColorByControl'

vi.mock('@/hooks/useMapStyle', () => ({ useMapStyle: () => ({ darkBasemap: false }) }))

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({ map: {} as Record<string, unknown> }))
vi.mock('@/components/route/RoutesMapView', () => ({
  RoutesMapView: (props: Record<string, unknown>) => {
    state.map = props
    return <div data-testid="routes-map" />
  },
}))
vi.mock('@/components/route/RouteSurfaceSummary', () => ({
  RouteSurfaceSummary: () => <div data-testid="surface-summary" />,
}))
vi.mock('@/components/route/RouteWaypointList', () => ({
  RouteWaypointList: () => <div data-testid="waypoint-list" />,
}))

import { OverviewMap, type OverviewAllModes, type OverviewLayerChild } from './OverviewMap'

beforeEach(stubOnScreen)

const items = [
  { id: 'a', name: 'A', routeSlug: 'a' },
  { id: 'b', name: 'B', routeSlug: 'b' },
]

const route = {
  slug: 'a',
  distance: 20_000,
  tracks: [
    {
      line: {
        type: 'LineString',
        coordinates: Array.from({ length: 5 }, (_, i) => [5, 45 + i * 0.009, 100, i * 5000]),
      },
      climbs: [],
      surfaceState: 'READY',
      surfaces: [{ surface: 'ASPHALT', distance: 20_000 }],
    },
  ],
  waypoints: [],
} as unknown as RouteDetailDto

const layerChild: OverviewLayerChild = {
  label: 'Étape 1',
  itemId: 'a',
  route,
  leg: weatherLeg('s1'),
  fullscreenPath: (c) => `/map/s1?color=${c}`,
}

const tripWinds = new Map([['a', { leg: weatherLeg('s1'), timezone: 'Europe/Paris' }]])
const windLegend = { mode: 'wind' }

function tripModes(over: Partial<OverviewAllModes> = {}): OverviewAllModes {
  return {
    options: ['stages', 'wind', 'difficulty'] as LineModeOption[],
    value: 'stages' as LineModeOption,
    onChange: vi.fn(),
    map: {
      winds: tripWinds,
      windColoring: 'wind',
      windAttribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
      windLegend: windLegend as never,
    },
    ...over,
  }
}

function show(
  props: {
    allModes?: OverviewAllModes
    layerChild?: OverviewLayerChild
    childChosen?: boolean
    kmMarkers?: boolean
    onLayer?: (c: string) => void
    climbs?: React.ComponentProps<typeof OverviewMap>['climbs']
  } = {}
) {
  const onLayer = props.onLayer ?? vi.fn()
  render(
    <MantineProvider>
      <MemoryRouter>
        <OverviewMap
          items={items}
          teamSlug="np"
          childChosen={props.childChosen ?? false}
          layerChild={'layerChild' in props ? props.layerChild : layerChild}
          onLayer={onLayer}
          allModes={props.allModes ?? tripModes()}
          subject="stage"
          modeTestId="trip-map-mode"
          kmMarkers={props.kmMarkers ?? false}
          timezone="Europe/Paris"
          forecasts={new Map()}
          highlightedItemId={null}
          onItemHover={() => {}}
          selectedItemId={null}
          onItemSelect={() => {}}
          climbs={props.climbs}
        />
      </MemoryRouter>
    </MantineProvider>
  )
  return { onLayer }
}

describe('OverviewMap (WEB-328)', () => {
  beforeEach(() => {
    state.map = {}
  })
  afterEach(cleanup)

  it('completes the modes of « Tous » with the layers of the child, without duplicates', async () => {
    show()
    await screen.findByTestId('routes-map')
    expect(plain(screen.getByTestId('trip-map-mode').textContent)).toBe(
      'ÉtapesMétéoDifficultéPenteRevêtement'
    )
  })

  it("hands the child's climbs to the map with a child chosen only (WEB-340)", async () => {
    const climbs = { layer: { refs: [] } as never, focus: { min: 1, max: 2 } }
    show({ childChosen: true, climbs })
    await screen.findByTestId('routes-map')
    const chosen = state.map.chosen as Record<string, unknown>
    expect(chosen.climbLayer).toBe(climbs.layer)
    expect(chosen.focus).toBe(climbs.focus)
    cleanup()
    show({ childChosen: false, climbs })
    await screen.findByTestId('routes-map')
    expect(state.map.chosen).toBeUndefined()
  })

  it('keeps a mode of « Tous » to the page, and sends a layer to the child', async () => {
    const allModes = tripModes()
    const { onLayer } = show({ allModes })
    await screen.findByTestId('routes-map')
    fireEvent.click(screen.getByLabelText('Météo'))
    expect(allModes.onChange).toHaveBeenCalledExactlyOnceWith('wind')
    expect(onLayer).not.toHaveBeenCalled()
    fireEvent.click(screen.getByLabelText('Pente'))
    expect(onLayer).toHaveBeenCalledExactlyOnceWith('grade')
  })

  it('hands the wind of « Tous » to the map, never with a child chosen', async () => {
    show()
    await screen.findByTestId('routes-map')
    expect(state.map.winds).toBe(tripWinds)
    expect(state.map.windLegend).toBe(windLegend)
    cleanup()
    show({ childChosen: true })
    await screen.findByTestId('routes-map')
    expect(state.map.winds).toBeUndefined()
    expect(state.map.windLegend).toBeUndefined()
  })

  it('passes kmMarkers as given and applies the test id', async () => {
    show({ kmMarkers: true })
    await screen.findByTestId('routes-map')
    expect(state.map.kmMarkers).toBe(true)
    expect(screen.getByTestId('trip-map-mode')).toBeTruthy()
  })

  it('offers only its own modes without a layer child', async () => {
    show({ layerChild: undefined })
    await screen.findByTestId('routes-map')
    expect(plain(screen.getByTestId('trip-map-mode').textContent)).toBe('ÉtapesMétéoDifficulté')
  })
})

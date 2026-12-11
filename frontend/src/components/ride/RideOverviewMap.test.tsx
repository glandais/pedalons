import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, useLocation } from 'react-router-dom'
import type { RouteDetailDto } from '@/api/dto'
import { stubOnScreen } from '@/test/onScreen'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'
import { plain, weatherLeg } from '@/test/weatherFixtures'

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

import { RideOverviewMap, type RideMapLayerGroup } from './RideOverviewMap'

// The map mounts once on screen (`DeferredMap`, WEB-96)
beforeEach(stubOnScreen)

const items = [
  { id: 'route-court', name: 'Chill', routeSlug: 'court' },
  { id: 'route-long', name: 'Rapide', routeSlug: 'long' },
]
const attribution = { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' }
const myWind: MapItemWind = { leg: weatherLeg('g2'), timezone: 'Europe/Paris' }

const route = {
  slug: 'long',
  distance: 20_000,
  tracks: [
    {
      line: {
        type: 'LineString',
        coordinates: Array.from({ length: 5 }, (_, i) => [5, 45 + i * 0.009, 100, i * 5000]),
      },
      climbs: [],
    },
  ],
  waypoints: [],
} as unknown as RouteDetailDto

const layerGroup = (overrides: Partial<RideMapLayerGroup> = {}): RideMapLayerGroup => ({
  label: 'Groupe G2',
  itemId: 'route-long',
  route,
  leg: myWind.leg,
  fullscreenPath: (color) => `/map/g2?color=${color}`,
  ...overrides,
})

function Probe() {
  const location = useLocation()
  return <span data-testid="location">{location.pathname + location.search}</span>
}

function show({
  grouped = false,
  group = layerGroup(),
  entry = '/ride',
  shown = items,
  onLayer = vi.fn(),
}: {
  grouped?: boolean
  group?: RideMapLayerGroup | null
  entry?: string
  shown?: typeof items
  onLayer?: (colorBy: string) => void
} = {}) {
  const onItemSelect = vi.fn()
  const view = (g: RideMapLayerGroup | null | undefined) => (
    <MantineProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Probe />
        <RideOverviewMap
          items={shown}
          teamSlug="np"
          grouped={grouped}
          layerGroup={g ?? undefined}
          onLayer={onLayer}
          attribution={attribution}
          timezone="Europe/Paris"
          forecasts={new Map([['route-long', myWind]])}
          highlightedItemId={null}
          onItemHover={() => {}}
          selectedItemId={null}
          onItemSelect={onItemSelect}
        />
      </MemoryRouter>
    </MantineProvider>
  )
  const { rerender, ...rest } = render(view(group))
  return {
    ...rest,
    onItemSelect,
    onLayer,
    again: (g: RideMapLayerGroup | undefined) => rerender(view(g)),
  }
}

const chosen = () => state.map.chosen as Record<string, unknown> | undefined

describe('RideOverviewMap (WEB-178, WEB-310)', () => {
  beforeEach(() => {
    state.map = {}
  })
  afterEach(cleanup)

  describe('« Tous »', () => {
    it('offers the layers of the group to whoever reads the ride, the routes by default', async () => {
      show()
      await screen.findByTestId('routes-map')
      expect(plain(screen.getByTestId('ride-map-mode').textContent)).toBe(
        'ParcoursPenteMétéoDifficulté'
      )
      expect(chosen()).toBeUndefined()
      expect(state.map.winds).toBeUndefined()
      expect([...(state.map.forecasts as Map<string, MapItemWind>).keys()]).toEqual(['route-long'])
      expect(screen.queryByTestId('surface-summary')).toBeNull()
    })

    it('asks the page for the layer chosen, and stays on « Parcours »', async () => {
      const { onLayer } = show()
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(onLayer).toHaveBeenCalledExactlyOnceWith('wind')
      fireEvent.click(screen.getByLabelText('Parcours'))
      expect(onLayer).toHaveBeenCalledOnce()
      expect(screen.getByTestId('location').textContent).toBe('/ride')
    })

    it('has no switch when no group has a route', async () => {
      show({ group: null })
      await screen.findByTestId('routes-map')
      expect(screen.queryByTestId('ride-map-mode')).toBeNull()
    })

    it('asks for the km markers on a single trace only', async () => {
      show({ shown: items.slice(0, 1) })
      await screen.findByTestId('routes-map')
      expect(state.map.kmMarkers).toBe(true)
      cleanup()
      show()
      await screen.findByTestId('routes-map')
      expect(state.map.kmMarkers).toBe(false)
    })
  })

  describe('a group chosen', () => {
    it("hands the group's trace to the map, on the grade by default, without « Parcours »", async () => {
      show({ grouped: true })
      await screen.findByTestId('routes-map')
      expect(plain(screen.getByTestId('ride-map-mode').textContent)).toBe('PenteMétéoDifficulté')
      expect(chosen()).toMatchObject({
        itemId: 'route-long',
        colorBy: 'grade',
        windLegend: undefined,
        fullscreenPath: '/map/g2?color=grade',
      })
      expect(state.map.winds).toBeUndefined()
      expect(state.map.kmMarkers).toBe(false)
      expect(chosen()?.kmMarkers).toBe(true)
      expect(screen.getByTestId('surface-summary')).toBeTruthy()
      expect(screen.getByTestId('waypoint-list')).toBeTruthy()
    })

    it('reads the mode in ?color= and writes it there, the fullscreen map in that mode', async () => {
      show({ grouped: true, entry: '/ride/g2?color=wind' })
      await screen.findByTestId('routes-map')
      expect(chosen()).toMatchObject({
        windLegend: { mode: 'wind', leg: myWind.leg, subject: 'group', attribution },
        lineAttribution: expect.stringContaining('Open-Meteo'),
        kmMarkers: false,
        fullscreenPath: '/map/g2?color=wind',
      })
      fireEvent.click(screen.getByLabelText('Difficulté'))
      expect(screen.getByTestId('location').textContent).toBe('/ride/g2?color=difficulty')
      expect(chosen()).toMatchObject({
        windLegend: { mode: 'difficulty' },
        fullscreenPath: '/map/g2?color=difficulty',
      })
      fireEvent.click(screen.getByLabelText('Pente'))
      expect(screen.getByTestId('location').textContent).toBe('/ride/g2')
    })

    it('falls back on the grade when the group has no forecast, the address keeping its choice', async () => {
      show({ grouped: true, entry: '/ride/g2?color=wind', group: layerGroup({ leg: undefined }) })
      await screen.findByTestId('routes-map')
      expect(chosen()).toMatchObject({ colorBy: 'grade', windLegend: undefined })
      expect(chosen()?.lineAttribution).toBeUndefined()
      expect(screen.getByTestId('location').textContent).toBe('/ride/g2?color=wind')
      expect(screen.queryByTestId('ride-map-mode')).toBeNull()
    })

    it.each(['wind', 'difficulty'])(
      'falls back on the grade when the forecast goes, from %s',
      async (mode) => {
        const { again } = show({ grouped: true, entry: `/ride/g2?color=${mode}` })
        await screen.findByTestId('routes-map')
        expect(chosen()?.windLegend).toBeDefined()
        again(layerGroup({ leg: undefined }))
        expect(chosen()?.windLegend).toBeUndefined()
      }
    )

    it('draws every trace neutral and offers no layer for a group without a route', async () => {
      show({ grouped: true, group: null })
      await screen.findByTestId('routes-map')
      expect(chosen()).toMatchObject({ itemId: null })
      expect(screen.queryByTestId('ride-map-mode')).toBeNull()
      expect(screen.queryByTestId('surface-summary')).toBeNull()
      expect(screen.queryByTestId('waypoint-list')).toBeNull()
    })
  })
})

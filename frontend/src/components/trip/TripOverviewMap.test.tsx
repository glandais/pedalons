import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { stubOnScreen } from '@/test/onScreen'
import type { RouteDetailDto, TripDto, TripStageDto, TripWeatherDto } from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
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

import { TripOverviewMap, type TripMapLayerStage } from './TripOverviewMap'

// The map mounts once on screen (`DeferredMap`, WEB-96)
beforeEach(stubOnScreen)

const stage = (id: string, timezone: string): TripStageDto =>
  ({ id, slug: id, name: id, timezone, route: { slug: `route-${id}` } }) as unknown as TripStageDto

const trip = (overrides: Partial<TripDto> = {}): TripDto =>
  ({
    id: 't1',
    slug: 'voyage',
    status: Status.PUBLISHED,
    finished: false,
    timezone: 'Europe/Paris',
    stages: [
      stage('s1', 'Europe/Paris'),
      stage('s2', 'Europe/Lisbon'),
      stage('s3', 'Europe/Lisbon'),
    ],
    ...overrides,
  }) as TripDto

const weather: TripWeatherDto = {
  status: WeatherStatus.OK,
  stages: [
    {
      stageId: 's1',
      leg: weatherLeg(undefined, { windExposure: { head: 30_000, cross: 0, tail: 0 } }),
      departure: { status: WeatherStatus.OK },
    },
    {
      stageId: 's2',
      leg: weatherLeg(undefined, { windExposure: { head: 0, cross: 4_000, tail: 16_000 } }),
      departure: { status: WeatherStatus.OK },
    },
    {
      stageId: 's3',
      leg: weatherLeg(undefined, { status: WeatherStatus.OUT_OF_RANGE }),
      departure: { status: WeatherStatus.OUT_OF_RANGE },
    },
  ],
  attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
}

const items = (t: TripDto) =>
  t.stages.map((s) => ({ id: s.id, name: s.name, routeSlug: s.route?.slug }))

const route = {
  slug: 'route-s1',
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

const layerStageOf = (overrides: Partial<TripMapLayerStage> = {}): TripMapLayerStage => ({
  label: 's1',
  itemId: 's1',
  route,
  leg: weather.stages[0].leg,
  fullscreenPath: (color) => `/stage-map?color=${color}`,
  ...overrides,
})

function Probe() {
  const location = useLocation()
  return <span data-testid="location">{location.pathname + location.search}</span>
}

function show({
  t = trip(),
  w = weather,
  staged = false,
  layerStage,
  entry = '/x',
  onLayer = vi.fn(),
}: {
  t?: TripDto
  w?: TripWeatherDto | null
  staged?: boolean
  layerStage?: TripMapLayerStage
  entry?: string
  onLayer?: (colorBy: string) => void
} = {}) {
  const view = (wx: TripWeatherDto | null, isStaged: boolean) => (
    <MantineProvider>
      <MemoryRouter initialEntries={[entry]}>
        <Probe />
        <TripOverviewMap
          trip={t}
          items={items(t)}
          teamSlug="np"
          weather={wx ?? undefined}
          staged={isStaged}
          layerStage={layerStage}
          onLayer={onLayer}
          timezone="Europe/Paris"
          highlightedItemId={null}
          onItemHover={() => {}}
          selectedItemId={null}
          onItemSelect={() => {}}
        />
      </MemoryRouter>
    </MantineProvider>
  )
  const { rerender, ...rest } = render(view(w, staged))
  return {
    ...rest,
    onLayer,
    again: ({
      w: wx = w,
      staged: isStaged = staged,
    }: {
      w?: TripWeatherDto | null
      staged?: boolean
    }) => rerender(view(wx, isStaged)),
  }
}

const chosen = () => state.map.chosen as Record<string, unknown> | undefined
const winds = () => state.map.winds as ReadonlyMap<string, MapItemWind> | undefined

describe('TripOverviewMap (WEB-118)', () => {
  beforeEach(() => {
    state.map = {}
  })
  afterEach(cleanup)

  it('offers « Étapes | Météo | Difficulté », one colour per stage by default', async () => {
    show()
    await screen.findByTestId('routes-map')
    expect(plain(screen.getByTestId('trip-map-mode').textContent)).toBe('ÉtapesMétéoDifficulté')
    expect(winds()).toBeUndefined()
    expect(state.map.windAttribution).toBeUndefined()
    expect(state.map.windLegend).toBeUndefined()
  })

  it('colours every stage with a forecast by its own wind, its badges in its own zone', async () => {
    show()
    await screen.findByTestId('routes-map')
    fireEvent.click(screen.getByLabelText('Météo'))
    expect([...winds()!.keys()]).toEqual(['s1', 's2'])
    expect(winds()!.get('s1')).toEqual({ leg: weather.stages[0].leg, timezone: 'Europe/Paris' })
    expect(winds()!.get('s2')).toEqual({ leg: weather.stages[1].leg, timezone: 'Europe/Lisbon' })
    expect(state.map.windAttribution).toEqual(weather.attribution)
    expect(state.map.windColoring).toBe('wind')
  })

  it('colours the same stages by their difficulty, said in the legend (WEB-247)', async () => {
    show()
    await screen.findByTestId('routes-map')
    fireEvent.click(screen.getByLabelText('Difficulté'))
    expect([...winds()!.keys()]).toEqual(['s1', 's2'])
    expect(state.map.windColoring).toBe('difficulty')
    expect(state.map.windAttribution).toEqual(weather.attribution)
    expect(state.map.windLegend).toMatchObject({ mode: 'difficulty', subject: 'trip' })
    expect(state.map.kmMarkers).toBe(false)
    fireEvent.click(screen.getByLabelText('Étapes'))
    expect(winds()).toBeUndefined()
    expect(state.map.windLegend).toBeUndefined()
    expect(state.map.kmMarkers).toBe(true)
  })

  it('asks for the km markers, except in the Météo mode (WEB-146)', async () => {
    show()
    await screen.findByTestId('routes-map')
    expect(state.map.kmMarkers).toBe(true)
    fireEvent.click(screen.getByLabelText('Météo'))
    expect(state.map.kmMarkers).toBe(false)
  })

  it("adds the stages' shares up in one legend, with the forecast's credit", async () => {
    show()
    await screen.findByTestId('routes-map')
    fireEvent.click(screen.getByLabelText('Météo'))
    expect(state.map.windLegend).toEqual({
      mode: 'wind',
      leg: expect.objectContaining({
        windExposure: { head: 30_000, cross: 4_000, tail: 16_000 },
        speedIsDefault: true,
      }),
      // Both stages ride at the default speed: said for the stages
      subject: 'trip',
      attribution: weather.attribution,
    })
  })

  it('offers no Météo mode on a cancelled trip, nor without a forecast', async () => {
    for (const t of [trip({ status: Status.CANCELLED })]) {
      show({ t })
      await screen.findByTestId('routes-map')
      expect(screen.queryByLabelText('Météo')).toBeNull()
      expect(winds()).toBeUndefined()
      cleanup()
    }
    show({ w: null })
    await screen.findByTestId('routes-map')
    expect(screen.queryByLabelText('Météo')).toBeNull()
  })

  it.each(['Météo', 'Difficulté'])(
    'falls back on the stages when a refetch loses the forecast, from %s',
    async (chosen) => {
      const { again } = show()
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText(chosen))
      expect(winds()).toBeDefined()
      again({ w: { ...weather, stages: [] } })
      expect(winds()).toBeUndefined()
      expect(screen.queryByTestId('trip-map-mode')).toBeNull()
      expect(state.map.windLegend).toBeUndefined()
    }
  )

  describe('the layers of a stage', () => {
    it('completes « Tous » with the stage’s layers', async () => {
      show({ layerStage: layerStageOf() })
      await screen.findByTestId('routes-map')
      expect(plain(screen.getByTestId('trip-map-mode').textContent)).toBe(
        'ÉtapesMétéoDifficultéPente'
      )
      expect(chosen()).toBeUndefined()
      cleanup()
      show({
        layerStage: layerStageOf({
          route: {
            ...route,
            tracks: [
              {
                ...route.tracks[0],
                surfaceState: 'READY',
                surfaces: [{ from: 0, to: 20000, surface: 'ASPHALT' }],
              },
            ],
          } as unknown as RouteDetailDto,
        }),
      })
      await screen.findByTestId('routes-map')
      expect(plain(screen.getByTestId('trip-map-mode').textContent)).toMatch(/PenteRevêtement$/)
    })

    it('sends the stage to the page for Pente, Météo staying a mode of « Tous »', async () => {
      const { onLayer } = show({ layerStage: layerStageOf() })
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText('Pente'))
      expect(onLayer).toHaveBeenCalledExactlyOnceWith('grade')
      fireEvent.click(screen.getByLabelText('Météo'))
      expect(onLayer).toHaveBeenCalledOnce()
      expect(winds()).toBeDefined()
    })

    it('with a stage chosen: its trace on the grade, no « Étapes », no wind of « Tous »', async () => {
      show({ staged: true, layerStage: layerStageOf() })
      await screen.findByTestId('routes-map')
      expect(chosen()).toMatchObject({ itemId: 's1' })
      expect(winds()).toBeUndefined()
      expect(plain(screen.getByTestId('trip-map-mode').textContent)).toBe('PenteMétéoDifficulté')
    })

    it('reads ?color= for the stage, its fullscreen map in that mode', async () => {
      show({ staged: true, layerStage: layerStageOf(), entry: '/x?color=wind' })
      await screen.findByTestId('routes-map')
      expect(chosen()?.fullscreenPath).toBe('/stage-map?color=wind')
    })

    it('draws every trace neutral and offers no switch for a stage without a route', async () => {
      show({ staged: true })
      await screen.findByTestId('routes-map')
      expect(chosen()).toMatchObject({ itemId: null })
      expect(screen.queryByTestId('trip-map-mode')).toBeNull()
    })

    it('keeps the mode of « Tous » across a stage and back', async () => {
      const { again } = show({ layerStage: layerStageOf() })
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText('Météo'))
      again({ staged: true })
      again({ staged: false })
      expect((screen.getByLabelText('Météo') as HTMLInputElement).checked).toBe(true)
    })
  })
})

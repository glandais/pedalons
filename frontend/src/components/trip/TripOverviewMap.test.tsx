import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { stubOnScreen } from '@/test/onScreen'
import type { TripDto, TripStageDto, TripWeatherDto } from '@/api/dto'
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

import { TripOverviewMap } from './TripOverviewMap'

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

function show(t: TripDto = trip(), w: TripWeatherDto | null = weather) {
  return render(
    <MantineProvider>
      <TripOverviewMap
        trip={t}
        items={items(t)}
        teamSlug="np"
        weather={w ?? undefined}
        highlightedItemId={null}
        onItemHover={() => {}}
      />
    </MantineProvider>
  )
}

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
      show(t)
      await screen.findByTestId('routes-map')
      expect(screen.queryByLabelText('Météo')).toBeNull()
      expect(winds()).toBeUndefined()
      cleanup()
    }
    show(trip(), null)
    await screen.findByTestId('routes-map')
    expect(screen.queryByLabelText('Météo')).toBeNull()
  })

  it.each(['Météo', 'Difficulté'])(
    'falls back on the stages when a refetch loses the forecast, from %s',
    async (chosen) => {
      const { rerender } = show()
      await screen.findByTestId('routes-map')
      fireEvent.click(screen.getByLabelText(chosen))
      expect(winds()).toBeDefined()
      const t = trip()
      rerender(
        <MantineProvider>
          <TripOverviewMap
            trip={t}
            items={items(t)}
            teamSlug="np"
            weather={{ ...weather, stages: [] }}
            highlightedItemId={null}
            onItemHover={() => {}}
          />
        </MantineProvider>
      )
      expect(winds()).toBeUndefined()
      expect(screen.queryByTestId('trip-map-mode')).toBeNull()
      expect(state.map.windLegend).toBeUndefined()
    }
  )
})

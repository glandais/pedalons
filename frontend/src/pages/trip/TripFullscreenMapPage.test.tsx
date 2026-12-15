import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import type { RouteDetailDto, TripDto, TripWeatherDto, WeatherLegDto } from '@/api/dto'
import { Status, WeatherStatus } from '@/api/dto'
import { weatherLeg } from '@/test/weatherFixtures'
import { pathVariants, paths } from '@/config/paths'
import type { ColorByOption } from '@/components/route/ColorByControl'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const state = vi.hoisted(() => ({
  trip: undefined as unknown,
  weather: undefined as unknown,
  route: undefined as unknown,
  view: {} as Record<string, unknown>,
}))

vi.mock('./tripDetailData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./tripDetailData')>()),
  useTripDetailData: () => ({
    trip: { data: state.trip, isLoading: false },
    weather: { data: state.weather },
    routes: { isLoading: false },
    routesBySlug: new Map(state.route ? [['boucle', state.route]] : []),
  }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/components/route/RouteFullscreenView', () => ({
  RouteFullscreenView: (props: Record<string, unknown>) => {
    state.view = props
    return <div data-testid="fullscreen-view" />
  },
}))

import { TripFullscreenMapPage } from './TripFullscreenMapPage'

const trip = (overrides: Partial<TripDto> = {}): TripDto =>
  ({
    id: 't1',
    slug: 'voyage',
    name: 'Tour du lac',
    dateTime: '2026-10-12T07:30:00Z',
    team: { slug: 'np', name: 'N Peloton', visibility: 'PUBLIC', accessible: true },
    status: Status.PUBLISHED,
    finished: false,
    timezone: 'Europe/Paris',
    routeSlug: 'boucle',
    stages: [],
    ...overrides,
  }) as unknown as TripDto

const tripWeather = (leg: WeatherLegDto): TripWeatherDto => ({
  status: WeatherStatus.OK,
  stages: [{ leg, departure: { status: leg.status } }],
  attribution: { name: 'Open-Meteo.com', url: 'https://open-meteo.com/' },
})

function UrlProbe() {
  return <div data-testid="url">{useLocation().search}</div>
}

function renderPage(suffix = '') {
  return render(
    <MantineProvider>
      <MemoryRouter initialEntries={[paths.tripMap('np', 'voyage') + suffix]}>
        <Routes>
          {Object.values(pathVariants.tripMap(':teamSlug', ':tripSlug')).map((path) => (
            <Route
              key={path}
              path={path}
              element={
                <>
                  <TripFullscreenMapPage />
                  <UrlProbe />
                </>
              }
            />
          ))}
          {Object.values(pathVariants.trip(':teamSlug', ':tripSlug')).map((path) => (
            <Route key={path} path={path} element={<div data-testid="trip-page" />} />
          ))}
        </Routes>
      </MemoryRouter>
    </MantineProvider>
  )
}

const windLeg = () => state.view.windLeg as WeatherLegDto | undefined

describe('TripFullscreenMapPage — a trip without stages (WEB-324)', () => {
  beforeEach(() => {
    state.trip = trip()
    state.weather = tripWeather(weatherLeg(undefined))
    state.route = {
      slug: 'boucle',
      name: 'Boucle',
      tracks: [],
      waypoints: [],
    } as unknown as RouteDetailDto
    state.view = {}
  })
  afterEach(cleanup)

  it("draws the trip's route with its single leg, read in the trip's zone, the grade without a mode", () => {
    renderPage()
    expect(screen.getByTestId('fullscreen-view')).toBeTruthy()
    expect(state.view.colorBy).toBe('grade')
    expect(state.view.title).toBe('Tour du lac')
    expect(windLeg()).toBe((state.weather as TripWeatherDto).stages[0].leg)
    expect(state.view.windAttribution).toEqual((state.weather as TripWeatherDto).attribution)
    expect(state.view.windSubject).toBe('stage')
    expect(state.view.timezone).toBe('Europe/Paris')
    expect(state.view.departure).toEqual({ date: '2026-10-12T07:30:00Z', zone: 'Europe/Paris' })
    expect(state.view.backTo).toBe(paths.trip('np', 'voyage'))
  })

  it('arrives in the mode the URL names, and writes a new one in place', () => {
    renderPage('?color=wind')
    expect(state.view.colorBy).toBe('wind')
    act(() => (state.view.onColorByChange as (c: ColorByOption) => void)('grade'))
    expect(screen.getByTestId('url').textContent).toBe('')
    act(() => (state.view.onColorByChange as (c: ColorByOption) => void)('wind'))
    expect(screen.getByTestId('url').textContent).toBe('?color=wind')
  })

  it('offers no Météo mode for a leg gone or not yet forecast, nor on a cancelled trip', () => {
    for (const status of [WeatherStatus.OUT_OF_RANGE, WeatherStatus.NOT_YET_AVAILABLE]) {
      state.weather = tripWeather(weatherLeg(undefined, { status }))
      renderPage('?color=wind')
      expect(windLeg()).toBeUndefined()
      expect(state.view.windAttribution).toBeUndefined()
      cleanup()
    }
    state.weather = tripWeather(weatherLeg(undefined))
    state.trip = trip({ status: Status.CANCELLED })
    renderPage('?color=wind')
    expect(windLeg()).toBeUndefined()
  })

  it('sends a trip with stages, or without a route, back to its page', () => {
    state.trip = trip({ stages: [{ id: 's1' } as never], routeSlug: undefined })
    renderPage()
    expect(screen.getByTestId('trip-page')).toBeTruthy()
    cleanup()

    state.trip = trip({ routeSlug: undefined })
    renderPage()
    expect(screen.getByTestId('trip-page')).toBeTruthy()
    cleanup()

    // A route the bulk read did not return
    state.trip = trip()
    state.route = undefined
    renderPage()
    expect(screen.getByTestId('trip-page')).toBeTruthy()
  })
})

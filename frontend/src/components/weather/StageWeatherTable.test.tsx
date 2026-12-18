import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { WeatherStatus } from '@/api/dto'
import type {
  RideWeatherSummaryDto,
  TripDto,
  TripStageWeatherDto,
  TripWeatherDto,
  WeatherLegDto,
} from '@/api/dto'
import { plain, weatherLeg } from '@/test/weatherFixtures'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { StageWeatherTable } from './StageWeatherTable'

const summary: RideWeatherSummaryDto = {
  status: WeatherStatus.OK,
  condition: 'PARTLY_CLOUDY',
  daylight: true,
  temperature: 9,
  temperatureMin: 9,
  temperatureMax: 13,
  maxPrecipitationProbability: 20,
  wind: { speed: 18, direction: 270, compass: 'W' },
}

const trip = {
  stages: [
    { id: 's1', name: 'Étape s1', timezone: 'Europe/Lisbon' },
    { id: 's2', name: 'Étape s2', timezone: 'Europe/Paris' },
    { id: 's3', name: 'Étape s3', timezone: 'Europe/Paris' },
  ],
} as unknown as TripDto

const startTime = '2026-10-26T07:00:00Z'
const okLeg = (extra: Partial<WeatherLegDto> = {}) =>
  weatherLeg(undefined, { summary, startTime, ...extra })
const stageWeather = (stageId: string, leg: WeatherLegDto): TripStageWeatherDto =>
  ({ stageId, leg }) as TripStageWeatherDto
const tripWeather = (
  stages: TripStageWeatherDto[],
  status: WeatherStatus = WeatherStatus.OK
): TripWeatherDto => ({ status, stages }) as TripWeatherDto

function LocationState() {
  return <output data-testid="nav-state">{JSON.stringify(useLocation().state)}</output>
}

function renderTable(
  weather: TripWeatherDto | undefined,
  trackStrokeOf: (id: string) => never | undefined = () => undefined,
  read: { trip?: TripDto; isLoading?: boolean; onRetry?: () => void } = {}
) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LocationState />
          <StageWeatherTable
            trip={read.trip ?? trip}
            weather={weather}
            stageTo={(stage) => `/trip/${stage.id}?color=1`}
            trackStrokeOf={trackStrokeOf}
            isLoading={read.isLoading ?? false}
            isFetching={false}
            onRetry={read.onRetry ?? (() => {})}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const allOk = () =>
  tripWeather([
    stageWeather('s1', okLeg()),
    stageWeather('s2', okLeg()),
    stageWeather('s3', okLeg()),
  ])

describe('StageWeatherTable (docs/LEDGER_*.md WEB-329)', () => {
  afterEach(cleanup)

  it('says the weather is unavailable, with a retry: told so, or the read failed (WEB-343)', () => {
    for (const weather of [tripWeather([], WeatherStatus.UNAVAILABLE), undefined]) {
      const onRetry = vi.fn()
      renderTable(weather, undefined, { onRetry })
      const notice = screen.getByRole('region', { name: 'Météo des étapes' })
      expect(notice.textContent).toContain("La météo n'est pas disponible pour le moment.")
      // On a phone too: no stage card says it.
      expect(notice.classList.contains('ride-wide-only')).toBe(false)
      fireEvent.click(within(notice).getByRole('button', { name: 'Réessayer' }))
      expect(onRetry).toHaveBeenCalledTimes(1)
      cleanup()
    }
  })

  it('says nothing while it loads, on a cancelled trip, nor for the other states', () => {
    const cancelled = { ...trip, status: 'CANCELLED' } as TripDto
    renderTable(undefined, undefined, { isLoading: true })
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
    cleanup()
    renderTable(undefined, undefined, { trip: cancelled })
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull()
    for (const status of [
      WeatherStatus.NOT_YET_AVAILABLE,
      WeatherStatus.NO_LOCATION,
      WeatherStatus.OUT_OF_RANGE,
    ]) {
      cleanup()
      renderTable(tripWeather([], status))
      expect(screen.queryByRole('region')).toBeNull()
    }
  })

  it('has one row per stage in the trip order, led by its address', () => {
    renderTable(allOk())
    const rows = screen.getAllByTestId('stage-weather-row')
    expect(rows.map((r) => within(r).getByRole('link').textContent)).toEqual([
      '1 · Étape s1',
      '2 · Étape s2',
      '3 · Étape s3',
    ])
    expect(within(rows[1]).getByRole('link').getAttribute('href')).toBe('/trip/s2?color=1')
    fireEvent.click(within(rows[1]).getByRole('link'))
    expect(screen.getByTestId('nav-state').textContent).toContain('"scrollTo":"meteo"')
  })

  it('dates each row on its own day, in the stage zone', () => {
    renderTable(allOk())
    const [lisbon, paris] = screen.getAllByTestId('stage-weather-row')
    expect(plain(lisbon.textContent)).toMatch(/lun\. 26 oct\.? · 07:00/)
    expect(plain(paris.textContent)).toMatch(/lun\. 26 oct\.? · 08:00/)
  })

  it('leaves out a stage with no route, a past one and one missing from the weather', () => {
    renderTable(
      tripWeather([
        stageWeather('s1', okLeg({ status: WeatherStatus.NO_LOCATION, summary: undefined })),
        stageWeather('s2', okLeg()),
        stageWeather('s3', okLeg()),
      ])
    )
    const titles = () =>
      screen.getAllByTestId('stage-weather-row').map((r) => within(r).getByRole('link').textContent)
    expect(titles()).toEqual(['2 · Étape s2', '3 · Étape s3'])
    cleanup()
    // s3 is missing from the weather: only s1 and s2 remain
    renderTable(tripWeather([stageWeather('s1', okLeg()), stageWeather('s2', okLeg())]))
    expect(titles()).toEqual(['1 · Étape s1', '2 · Étape s2'])
    cleanup()
    renderTable(
      tripWeather([
        stageWeather('s1', okLeg({ status: WeatherStatus.OUT_OF_RANGE, summary: undefined })),
        stageWeather('s2', okLeg()),
      ])
    )
    // a single stage left: under two rows, no table
    expect(screen.queryByTestId('stage-weather-table')).toBeNull()
  })

  it('keeps the trip number when an earlier stage is gone', () => {
    renderTable(
      tripWeather([
        stageWeather('s1', okLeg({ status: WeatherStatus.OUT_OF_RANGE, summary: undefined })),
        stageWeather('s2', okLeg()),
        stageWeather('s3', okLeg()),
      ])
    )
    const links = screen
      .getAllByTestId('stage-weather-row')
      .map((r) => within(r).getByRole('link').textContent)
    expect(links).toEqual(['2 · Étape s2', '3 · Étape s3'])
  })

  it('renders nothing without a forecast', () => {
    for (const weather of [
      undefined,
      tripWeather(
        [stageWeather('s1', okLeg()), stageWeather('s2', okLeg())],
        WeatherStatus.OUT_OF_RANGE
      ),
      tripWeather(
        [stageWeather('s1', okLeg()), stageWeather('s2', okLeg())],
        WeatherStatus.NOT_YET_AVAILABLE
      ),
    ]) {
      const { container, unmount } = renderTable(weather)
      expect(container.querySelector('[data-testid="stage-weather-table"]')).toBeNull()
      unmount()
    }
  })

  it('bolds no row, and names the table and its column', () => {
    renderTable(allOk())
    for (const r of screen.getAllByTestId('stage-weather-row')) {
      expect(within(r).getByRole('link').getAttribute('style') ?? '').not.toContain('700')
    }
    const table = screen.getByTestId('stage-weather-table')
    expect(table.getAttribute('aria-labelledby')).toBe('trip-stages-weather-title')
    expect(document.getElementById('trip-stages-weather-title')?.textContent).toBe(
      'Météo des étapes'
    )
    expect(within(table).getByText('Étape', { selector: 'th' })).toBeTruthy()
  })

  it('draws a swatch only where a stroke is given', () => {
    renderTable(allOk(), (id) =>
      id === 's2' ? ({ color: '#ff0000', dashed: false } as never) : undefined
    )
    const [a, b, c] = screen.getAllByTestId('stage-weather-row')
    expect(a.querySelector('[data-trace-swatch]')).toBeNull()
    expect(b.querySelector('[data-trace-swatch]')).not.toBeNull()
    expect(c.querySelector('[data-trace-swatch]')).toBeNull()
  })
})

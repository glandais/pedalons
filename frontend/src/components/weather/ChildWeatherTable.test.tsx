import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { WeatherStatus } from '@/api/dto'
import type { RideWeatherSummaryDto, WeatherLegDto } from '@/api/dto'
import { usePreferencesStore } from '@/store/preferencesStore'
import { weatherLeg } from '@/test/weatherFixtures'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import {
  ChildWeatherTable,
  type ChildWeatherRow,
  type ChildWeatherTableProps,
} from './ChildWeatherTable'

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

const row = (
  id: string,
  leg: WeatherLegDto,
  extra: Partial<ChildWeatherRow> = {}
): ChildWeatherRow => ({
  id,
  title: `Child ${id}`,
  to: `/child/${id}`,
  leg,
  timezone: 'UTC',
  ...extra,
})

const okLeg = (id: string, extra: Partial<WeatherLegDto> = {}) =>
  weatherLeg(id, { summary, ...extra })

/** Shows the navigation state of the current location. */
function LocationState() {
  return <output data-testid="nav-state">{JSON.stringify(useLocation().state)}</output>
}

function renderTable(rows: ChildWeatherRow[], props: Partial<ChildWeatherTableProps> = {}) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <LocationState />
          <ChildWeatherTable
            rows={rows}
            departure="time"
            title="Title"
            caption="Caption"
            childColumn="Child"
            titleId="the-title"
            testId="the-table"
            rowTestId="the-row"
            {...props}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('ChildWeatherTable (docs/LEDGER_*.md WEB-328)', () => {
  beforeEach(() => usePreferencesStore.setState({ unitSystem: 'METRIC' }))
  afterEach(cleanup)

  it('has one row per child in the order received, the link carrying the weather anchor', () => {
    renderTable([row('b', okLeg('b')), row('a', okLeg('a'))])
    const rows = screen.getAllByTestId('the-row')
    expect(rows.map((r) => within(r).getByRole('link').textContent)).toEqual(['Child b', 'Child a'])
    expect(within(rows[0]).getByRole('link').getAttribute('href')).toBe('/child/b')
    fireEvent.click(within(rows[0]).getByRole('link'))
    expect(screen.getByTestId('nav-state').textContent).toContain('"scrollTo":"meteo"')
  })

  it('applies the given ids', () => {
    renderTable([row('a', okLeg('a')), row('b', okLeg('b'))])
    const table = screen.getByTestId('the-table')
    expect(table.getAttribute('aria-labelledby')).toBe('the-title')
    expect(document.getElementById('the-title')?.textContent).toBe('Title')
    expect(within(table).getByText('Child', { selector: 'th' })).toBeTruthy()
  })

  it('leaves out a row whose leg carries no times', () => {
    renderTable([
      row('a', okLeg('a')),
      row('b', okLeg('b')),
      row('c', okLeg('c', { status: WeatherStatus.UNAVAILABLE })),
    ])
    expect(screen.getAllByTestId('the-row')).toHaveLength(2)
  })

  it('renders nothing under two rows, or with no forecast', () => {
    const { container, unmount } = renderTable([row('a', okLeg('a'))])
    expect(container.querySelector('[data-testid="the-table"]')).toBeNull()
    unmount()
    const notYet = (id: string) =>
      okLeg(id, { status: WeatherStatus.NOT_YET_AVAILABLE, summary: undefined })
    const second = renderTable([row('a', notYet('a')), row('b', notYet('b'))])
    expect(second.container.querySelector('[data-testid="the-table"]')).toBeNull()
  })

  it('says « – » for a leg without a forecast', () => {
    renderTable([
      row('a', okLeg('a')),
      row('b', okLeg('b', { status: WeatherStatus.NOT_YET_AVAILABLE, summary: undefined })),
    ])
    const second = screen.getAllByTestId('the-row')[1]
    expect(within(second).getAllByText('–')).toHaveLength(3)
  })

  it('bolds only the emphasized row', () => {
    renderTable([row('a', okLeg('a'), { emphasized: true }), row('b', okLeg('b'))])
    const [a, b] = screen.getAllByTestId('the-row').map((r) => within(r).getByRole('link'))
    expect(a.getAttribute('style')).toContain('700')
    expect(b.getAttribute('style') ?? '').not.toContain('700')
  })

  it('draws a swatch only with a stroke', () => {
    renderTable([
      row('a', okLeg('a'), { stroke: { color: '#ff0000', dashed: false } as never }),
      row('b', okLeg('b')),
    ])
    const [a, b] = screen.getAllByTestId('the-row')
    expect(a.querySelector('[data-trace-swatch]')).not.toBeNull()
    expect(b.querySelector('[data-trace-swatch]')).toBeNull()
  })

  it('reads each row on its own day and zone with departure="day"', () => {
    renderTable(
      [
        row('paris', okLeg('paris', { startTime: '2026-04-12T07:00:00Z' }), {
          timezone: 'Europe/Paris',
        }),
        row('lisbon', okLeg('lisbon', { startTime: '2026-04-13T08:30:00Z' }), {
          timezone: 'Europe/Lisbon',
        }),
      ],
      { departure: 'day' }
    )
    const [paris, lisbon] = screen.getAllByTestId('the-row')
    expect(paris.textContent).toMatch(/12 avr\.?.*09:00/)
    expect(lisbon.textContent).toMatch(/13 avr\.?.*09:30/)
  })

  it('shows the day and the hour of each zone with departure="day", the hour alone with "time"', () => {
    const rows = [
      row('paris', okLeg('paris', { startTime: '2026-04-12T07:00:00Z' }), {
        timezone: 'Europe/Paris',
      }),
      row('tokyo', okLeg('tokyo', { startTime: '2026-04-12T07:00:00Z' }), {
        timezone: 'Asia/Tokyo',
      }),
    ]
    const { unmount } = renderTable(rows, { departure: 'day' })
    const [paris, tokyo] = screen.getAllByTestId('the-row')
    expect(paris.textContent).toMatch(/12 avr\.?.*09:00/)
    expect(tokyo.textContent).toMatch(/12 avr\.?.*16:00/)
    unmount()
    renderTable(rows)
    const [p2, t2] = screen.getAllByTestId('the-row')
    expect(p2.textContent).toContain('09:00')
    expect(p2.textContent).not.toMatch(/avr/)
    expect(t2.textContent).toContain('16:00')
  })
})

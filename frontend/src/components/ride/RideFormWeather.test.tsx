import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { WeatherStatus, type PointWeatherDto } from '@/api/dto'
import type { DepartureWeatherState } from '@/hooks/useDepartureWeather'
import { conditions } from '@/test/weatherFixtures'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { RideFormWeather, type RideFormWeatherProps } from './RideFormWeather'

const attribution = { name: 'Open-Meteo', url: 'https://open-meteo.com' }
const weather = (status: WeatherStatus, extra: Partial<PointWeatherDto> = {}): PointWeatherDto => ({
  departure: { status, conditions: status === 'OK' || status === 'STALE' ? conditions : undefined },
  attribution,
  ...extra,
})

function renderWeather(state: DepartureWeatherState, props: Partial<RideFormWeatherProps> = {}) {
  return render(
    <MantineProvider>
      <RideFormWeather
        state={state}
        source="startPlace"
        at="2026-12-01T08:00:00Z"
        zone="Europe/Paris"
        {...props}
      />
    </MantineProvider>
  )
}

afterEach(cleanup)

describe('RideFormWeather', () => {
  it('renders nothing when idle', () => {
    renderWeather({ kind: 'idle' })
    expect(screen.queryByTestId('ride-form-weather')).toBeNull()
  })

  it.each(['loading', 'pending'] as const)('marks the %s state', (kind) => {
    renderWeather({ kind })
    expect(screen.getByTestId('ride-form-weather').dataset.state).toBe(kind)
  })

  it('shows the forecast of the start place with its hint and credit', () => {
    renderWeather({ kind: 'ready', weather: weather(WeatherStatus.OK) })
    const box = screen.getByTestId('ride-form-weather')
    expect(box.dataset.state).toBe('ready')
    expect(box.dataset.status).toBe('OK')
    expect(screen.getByText('Au départ')).toBeTruthy()
    expect(screen.getByText('Open-Meteo')).toBeTruthy()
  })

  it('names the route when the forecast is for its start', () => {
    renderWeather(
      { kind: 'ready', weather: weather(WeatherStatus.STALE) },
      { source: 'routeStart', routeName: 'Col de la Croix' }
    )
    expect(screen.getByText('Au départ du parcours')).toBeTruthy()
    expect(screen.getByText(/Col de la Croix/)).toBeTruthy()
    expect(screen.getByTestId('ride-form-weather').dataset.status).toBe('STALE')
  })

  it('says when the forecast is not yet available', () => {
    renderWeather({ kind: 'ready', weather: weather(WeatherStatus.NOT_YET_AVAILABLE) })
    expect(screen.getByTestId('ride-form-weather').dataset.status).toBe('NOT_YET_AVAILABLE')
    expect(screen.getByText('Open-Meteo')).toBeTruthy()
  })

  it('says a past date has no forecast', () => {
    renderWeather({ kind: 'ready', weather: weather(WeatherStatus.OUT_OF_RANGE) })
    expect(screen.getByTestId('ride-form-weather').dataset.status).toBe('OUT_OF_RANGE')
    expect(screen.queryByText('Open-Meteo')).toBeNull()
  })

  it.each(['unavailable', 'error'] as const)('offers a retry in the %s state', (kind) => {
    const retry = vi.fn()
    renderWeather({ kind, retry })
    expect(screen.getByTestId('ride-form-weather').dataset.state).toBe(kind)
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(retry).toHaveBeenCalledTimes(1)
  })

  it('has no button and no credit when rate limited', () => {
    renderWeather({ kind: 'rateLimited' })
    expect(screen.getByTestId('ride-form-weather').dataset.state).toBe('rateLimited')
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByText('Open-Meteo')).toBeNull()
  })

  it('renders nothing for a forecast without a location', () => {
    renderWeather({ kind: 'ready', weather: weather(WeatherStatus.NO_LOCATION) })
    expect(screen.queryByTestId('ride-form-weather')).toBeNull()
  })
})

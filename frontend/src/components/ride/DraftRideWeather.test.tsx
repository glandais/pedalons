import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { WeatherStatus, type RideDto, type RouteDetailDto } from '@/api/dto'
import type { DepartureWeatherState } from '@/hooks/useDepartureWeather'
import { conditions } from '@/test/weatherFixtures'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const ready: DepartureWeatherState = {
  kind: 'ready',
  weather: {
    departure: { status: WeatherStatus.OK, conditions },
    attribution: { name: 'Open-Meteo', url: 'https://open-meteo.com' },
  },
}
const asked = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/useDepartureWeather', () => ({
  useDepartureWeather: (...args: unknown[]) => {
    asked(...args)
    return args[1] ? ready : { kind: 'idle' }
  },
}))

import { DraftRideWeather } from './DraftRideWeather'

const point = (lng: number, lat: number) => ({ type: 'Point', coordinates: [lng, lat] })
const ride = (extra: object) =>
  ({
    dateTime: '2026-12-23T19:30:00Z',
    timezone: 'Europe/Paris',
    groups: [{ id: 'g1' }, { id: 'g2', routeSlug: 'boucle' }],
    ...extra,
  }) as unknown as RideDto
const routes = new Map([
  ['boucle', { name: 'Boucle du lac', start: point(6.1, 45.8) } as unknown as RouteDetailDto],
])
const show = (r: RideDto, bySlug = routes) =>
  render(
    <MantineProvider>
      <DraftRideWeather ride={r} teamSlug="club" routesBySlug={bySlug} />
    </MantineProvider>
  )

afterEach(() => {
  cleanup()
  asked.mockClear()
})

describe('DraftRideWeather', () => {
  it('reads the forecast at the start place, at the departure, and says what publishing adds', () => {
    show(ride({ startPlace: { geometry: point(-1.55, 47.2) } }))
    expect(asked).toHaveBeenLastCalledWith(
      'club',
      { lat: 47.2, lng: -1.55 },
      new Date('2026-12-23T19:30:00Z')
    )
    expect(screen.getByRole('heading', { name: 'Météo au départ' })).toBeTruthy()
    expect(screen.getByText(/une fois la sortie publiée/)).toBeTruthy()
    expect(screen.queryByText(/formulaire/)).toBeNull()
  })

  it("falls back on the start of the first group's route that has one", () => {
    show(ride({}))
    expect(asked.mock.lastCall?.[1]).toEqual({ lat: 45.8, lng: 6.1 })
    expect(screen.getByText(/Boucle du lac/)).toBeTruthy()
  })

  it('draws nothing without a place nor a route', () => {
    show(ride({ groups: [{ id: 'g1' }] }), new Map())
    expect(screen.queryByRole('heading')).toBeNull()
  })
})

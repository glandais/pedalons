import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { GeneratedRouteDto, RouteGeneratorCatalogEntryDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { CatalogRose } from './CatalogRose'
import { shownIndex } from './useRouteGeneratorCatalog'

const route = (distanceM: number, teamShare: number): GeneratedRouteDto => ({
  polyline: '_p~iF~ps|U',
  distanceM,
  ascentM: 600,
  descentM: 600,
  teamShare,
  unpavedShare: 0,
  sharedM: 0,
  crossings: 0,
  bounds: { minLat: 45, minLon: 5, maxLat: 45.1, maxLon: 5.1 },
})

const ROUTES: RouteGeneratorCatalogEntryDto[] = [
  { bearing: 'NE', route: route(81000, 0.35) },
  { bearing: 'SW', route: route(78000, 0.5) },
]

function renderRose(props: Partial<React.ComponentProps<typeof CatalogRose>> = {}) {
  const handlers = { onBearing: vi.fn(), onHover: vi.fn(), onOpen: vi.fn() }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <CatalogRose
          routes={ROUTES}
          band={80}
          bearing={undefined}
          type="ROAD"
          openLabel="Ouvrir dans l'éditeur"
          {...handlers}
          {...props}
        />
      </MantineProvider>
    </QueryClientProvider>
  )
  return handlers
}

describe('shownIndex (WEB-312)', () => {
  it('is the loop of the bearing, else the first one served', () => {
    expect(shownIndex(ROUTES, 'SW')).toBe(1)
    expect(shownIndex(ROUTES, undefined)).toBe(0)
    expect(shownIndex(ROUTES, 'N')).toBe(0)
  })
})

describe('CatalogRose (WEB-312)', () => {
  afterEach(cleanup)

  it('lays the eight bearings around the band, each loop with its distance and team share', () => {
    renderRose({ preparedAt: '2026-12-14T03:10:00Z' })
    const rose = screen.getByRole('group', { name: 'Boucles par direction' })
    // Eight petals, the centre is the band and no button
    expect(rose.querySelectorAll('button')).toHaveLength(8)
    expect(rose.textContent).toMatch(/80\s+km/)
    const ne = screen.getByRole('button', { name: /^Nord-est : 81,0\s+km, 35/ })
    expect(ne.getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: /^Sud-ouest : 78,0\s+km, 50/ })).toBeTruthy()
    expect(
      (screen.getByRole('button', { name: 'Nord : pas de boucle préparée' }) as HTMLButtonElement)
        .disabled
    ).toBe(true)
    expect(screen.getByText('Boucle · Nord-est')).toBeTruthy()
    expect(screen.getByText(/^Préparées le /)).toBeTruthy()
  })

  it('chooses a petal by its bearing and highlights its line on hover', () => {
    const { onBearing, onHover } = renderRose()
    const sw = screen.getByRole('button', { name: /^Sud-ouest : / })
    fireEvent.mouseEnter(sw)
    expect(onHover).toHaveBeenLastCalledWith(1)
    fireEvent.click(sw)
    expect(onBearing).toHaveBeenCalledExactlyOnceWith('SW')
  })

  it('opens the loop shown', () => {
    const { onOpen } = renderRose({ bearing: 'SW' })
    fireEvent.click(screen.getByRole('button', { name: "Ouvrir dans l'éditeur" }))
    expect(onOpen).toHaveBeenCalledExactlyOnceWith(ROUTES[1].route)
  })
})

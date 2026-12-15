import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import type { RouteRetouchOfferDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const offers = new Map<string, RouteRetouchOfferDto>()
vi.mock('../routeMenu/useDeriveOffers', () => ({ useDeriveOffers: () => ({ offers }) }))

import { SheetBlockVariant } from './SheetBlockVariant'
import type { SheetRouteCore } from './useSheetRouteActions'

const routes = {
  busy: false,
  context: { teamSlug: 'team' },
  creation: { cost: { kind: 'free' } },
  keyOf: (index: number) => `key-${index}`,
  routeInfo: () => ({ name: 'La boucle', mark: '' }),
} as unknown as SheetRouteCore

const sheet = () => (
  <MantineProvider>
    <SheetBlockVariant
      block={{ key: 'b', indices: [0], routeSlug: 'boucle' }}
      groups={[{ name: 'A', routeSlug: 'boucle' }] as never}
      routes={routes}
      label={() => 'Groupe A'}
      leading={<button type="button">Changer</button>}
    />
  </MantineProvider>
)

afterEach(() => {
  cleanup()
  offers.clear()
})

describe('SheetBlockVariant', () => {
  it('keeps « Changer » and its focus when the offer of a variant arrives (WEB-335)', () => {
    const { rerender } = render(sheet())
    const change = screen.getByRole('button', { name: 'Changer' })
    change.focus()
    expect(screen.queryByTestId('sheet-route-0-variant')).toBeNull()

    offers.set('boucle', {
      available: true,
      operations: ['RESIZE'],
      originalDistanceM: 80_000,
      minDistanceKm: 40,
      maxDistanceKm: 120,
    })
    rerender(sheet())

    expect(screen.getByTestId('sheet-route-0-variant')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Changer' })).toBe(change)
    expect(document.activeElement).toBe(change)
  })
})

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { Practice, SurfaceType, WindDirection, type ListRoutesParams } from '@/api/dto'
import type { RoutePickerContext } from '@/lib/routePickerContext'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const calls: { params: ListRoutesParams; enabled: boolean | undefined }[] = []
let response: { routes: unknown[]; total: number } = { routes: [], total: 0 }

vi.mock('@/api/endpoints/routes/routes', () => ({
  useListRoutes: (
    _team: string,
    params: ListRoutesParams,
    options?: { query?: { enabled?: boolean } }
  ) => {
    calls.push({ params, enabled: options?.query?.enabled })
    return { data: response, isPending: false, error: null }
  },
}))

import { RoutePickerModal } from './RoutePickerModal'

const lastCall = () => calls[calls.length - 1]

const context = (over: Partial<RoutePickerContext> = {}): RoutePickerContext => ({
  canSortByLastUsed: true,
  start: { lat: 45, lng: 5 },
  practice: Practice.GRAVEL,
  wind: WindDirection.WEST,
  ...over,
})

const route = (over: Record<string, unknown> = {}) => ({
  id: 'r1',
  slug: 'r1',
  name: 'Boucle',
  distance: 50000,
  elevationGain: 500,
  surfaceType: SurfaceType.GRAVEL,
  media: { markdown: '', assets: {} },
  ...over,
})

function renderModal(props: Partial<React.ComponentProps<typeof RoutePickerModal>> = {}) {
  return render(
    <MantineProvider>
      <RoutePickerModal isOpen onClose={() => {}} onSelect={() => {}} teamSlug="team" {...props} />
    </MantineProvider>
  )
}

beforeEach(() => {
  calls.length = 0
  response = { routes: [], total: 0 }
})
afterEach(cleanup)

describe('RoutePickerModal', () => {
  it('asks for nothing while closed', () => {
    renderModal({ isOpen: false, context: context() })
    expect(calls.every((c) => c.enabled === false)).toBe(true)
  })

  it('sends the historical request without a context', () => {
    renderModal()
    expect(lastCall().params).toEqual({
      page: 0,
      size: 20,
      search: undefined,
      excludeDeleted: true,
    })
    expect(lastCall().enabled).toBe(true)
  })

  it('presets the filters from the context and shows the chips', () => {
    renderModal({ context: context() })
    expect(lastCall().params).toMatchObject({
      surfaceType: ['GRAVEL', 'MIXED'],
      nearRadius: 300,
      nearType: 'START',
      windDirection: 'WEST',
      sortBy: 'LAST_USED',
      view: 'COMPACT',
    })
    expect(screen.getByTestId('route-picker-chip-near').textContent).toContain(
      'À moins de 300\u00a0m du départ'
    )
    expect(screen.getByTestId('route-picker-chip-surface').textContent).toContain('Gravel ou mixte')
    expect(screen.getByTestId('route-picker-chip-wind').textContent).toContain(
      "Retour vent de dos (vent d'ouest)"
    )
  })

  it('takes the presets of the context it is opened with', () => {
    const view = renderModal({ isOpen: false, context: context({ practice: undefined }) })
    view.rerender(
      <MantineProvider>
        <RoutePickerModal
          isOpen
          onClose={() => {}}
          onSelect={() => {}}
          teamSlug="team"
          context={context()}
        />
      </MantineProvider>
    )
    expect(lastCall().enabled).toBe(true)
    expect(lastCall().params).toMatchObject({ surfaceType: ['GRAVEL', 'MIXED'] })
  })

  it('drops the wind from the request when its chip is removed', () => {
    renderModal({ context: context() })
    const chip = screen.getByTestId('route-picker-chip-wind')
    fireEvent.click(within(chip).getByRole('button'))
    expect('windDirection' in lastCall().params).toBe(false)
    expect(screen.queryByTestId('route-picker-chip-wind')).toBeNull()
  })

  it('forgets a lifted chip once closed: the next opening is preset again', () => {
    const modal = (isOpen: boolean) => (
      <MantineProvider>
        <RoutePickerModal
          isOpen={isOpen}
          onClose={() => {}}
          onSelect={() => {}}
          teamSlug="team"
          context={context()}
        />
      </MantineProvider>
    )
    const view = render(modal(true))
    fireEvent.click(within(screen.getByTestId('route-picker-chip-wind')).getByRole('button'))
    expect('windDirection' in lastCall().params).toBe(false)
    view.rerender(modal(false))
    view.rerender(modal(true))
    expect(lastCall().params).toMatchObject({ windDirection: 'WEST' })
  })

  it('never sorts by last use without the right', () => {
    renderModal({ context: context({ canSortByLastUsed: false }) })
    expect('sortBy' in lastCall().params).toBe(false)
    expect(screen.queryByText('Dernière utilisation')).toBeNull()
  })

  it('offers the filtered empty state, clears and generates', () => {
    const onGenerate = vi.fn()
    renderModal({ context: context(), onGenerate })
    expect(screen.getByTestId('route-picker-empty')).toBeTruthy()
    fireEvent.click(screen.getByText('Générer un parcours gravel'))
    expect(onGenerate).toHaveBeenCalled()
    fireEvent.click(screen.getByText('Retirer les filtres'))
    const p = lastCall().params
    expect('surfaceType' in p || 'nearRadius' in p || 'windDirection' in p).toBe(false)
    expect(p.sortBy).toBe('LAST_USED')
    expect(screen.queryByTestId('route-picker-empty')).toBeNull()
  })

  it('shows the card details', () => {
    const past = new Date(Date.now() - 86_400_000 * 30).toISOString()
    const future = new Date(Date.now() + 86_400_000 * 30).toISOString()
    response = {
      total: 3,
      routes: [
        route({
          id: 'a',
          slug: 'a',
          lastUsedAt: future,
          start: { type: 'Point', coordinates: [5, 45] },
        }),
        route({
          id: 'b',
          slug: 'b',
          lastUsedAt: past,
          start: { type: 'Point', coordinates: [5.2, 45] },
          end: { type: 'Point', coordinates: [5.2, 45] },
        }),
        route({ id: 'c', slug: 'c' }),
      ],
    }
    renderModal({ context: context({ end: { lat: 45, lng: 5 } }) })
    const cards = screen.getAllByTestId('route-picker-card')
    expect(cards).toHaveLength(3)
    expect(cards[0].textContent).toContain('Prévu le')
    expect(cards[1].textContent).toContain('Utilisé le')
    expect(cards[0].textContent).not.toContain('Arrive à')
    expect(cards[1].textContent).toContain('Départ à')
    expect(cards[1].textContent).toContain("du lieu d'arrivée de l'étape")
    expect(cards[2].textContent).toContain('Jamais utilisé')
  })
})

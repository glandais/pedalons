import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RouteRetouchOfferDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

const offerFetch = vi.fn()
vi.mock('@/api/endpoints/route-generator/route-generator', () => ({
  getGetRouteRetouchOfferQueryOptions: (
    teamSlug: string,
    slug: string,
    options: { query?: Record<string, unknown> }
  ) => ({
    queryKey: ['retouch-offer', teamSlug, slug],
    queryFn: () => offerFetch(slug),
    ...options.query,
  }),
}))

import { RideRouteMenu, type RideRouteMenuProps, type RouteMenuSource } from './RideRouteMenu'

const offer = (over: Partial<RouteRetouchOfferDto> = {}): RouteRetouchOfferDto => ({
  available: true,
  operations: ['RESIZE', 'MOVE_END'],
  ...over,
})

const groupA: RouteMenuSource = { key: '0', label: 'Groupe A', routeSlug: 'a', distanceM: 60000 }
const groupB: RouteMenuSource = { key: '1', label: 'Groupe B', routeSlug: 'b' }

function renderMenu(props: Partial<RideRouteMenuProps> = {}) {
  const handlers = {
    onSelect: vi.fn(),
    onGenerate: vi.fn(),
    onImport: vi.fn(),
    onDraw: vi.fn(),
    onSameAs: vi.fn(),
    onDerive: vi.fn(),
  }
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <RideRouteMenu testId="rm" teamSlug="t" hasRoute={false} {...handlers} {...props} />
      </MantineProvider>
    </QueryClientProvider>
  )
  return handlers
}

const open = () => fireEvent.click(screen.getByTestId('rm-more'))
const item = (id: string) => screen.findByTestId(`rm-item-${id}`)
const isDisabled = (el: HTMLElement) =>
  el.hasAttribute('disabled') || el.getAttribute('data-disabled') === 'true'

beforeEach(() => offerFetch.mockReset())
afterEach(cleanup)

describe('RideRouteMenu', () => {
  it('labels the main button after hasRoute and selects', () => {
    const h = renderMenu()
    fireEvent.click(screen.getByText('Sélectionner un parcours'))
    expect(h.onSelect).toHaveBeenCalled()
    cleanup()
    renderMenu({ hasRoute: true })
    expect(screen.getByText('Changer de parcours')).toBeTruthy()
  })

  it('replaces the main label, and names its subject for screen readers', () => {
    renderMenu({ selectLabel: 'Changer pour les 2 groupes', subject: 'Groupe A et Groupe B' })
    const main = screen.getByTestId('rm')
    expect(main.textContent).toBe('Changer pour les 2 groupes')
    expect(main.getAttribute('aria-label')).toBe(
      'Changer pour les 2 groupes : Groupe A et Groupe B'
    )
    expect(screen.getByTestId('rm-more').getAttribute('aria-label')).toBe(
      'Autres façons de choisir un parcours : Groupe A et Groupe B'
    )
  })

  it('compact: only a « … » button, the whole menu behind it under its label', async () => {
    renderMenu({ compactLabel: 'Donner un autre parcours à ce groupe', subject: 'Groupe B' })
    expect(screen.queryByTestId('rm')).toBeNull()
    expect(screen.getByTestId('rm-more').getAttribute('aria-label')).toBe(
      'Donner un autre parcours à ce groupe : Groupe B'
    )
    open()
    await item('select')
    expect(screen.getByText('Donner un autre parcours à ce groupe')).toBeTruthy()
  })

  it('waits while a file of this menu is being imported (WEB-237)', () => {
    renderMenu({ importing: true })
    expect(screen.getByTestId('rm').hasAttribute('data-loading')).toBe(true)
    expect(isDisabled(screen.getByTestId('rm-more'))).toBe(true)
  })

  it('shows no group sections on the ride', async () => {
    renderMenu()
    open()
    await item('import')
    expect(screen.queryByText('Même parcours que')).toBeNull()
    expect(screen.queryByText('Dérivé de')).toBeNull()
  })

  it('omits Generate without onGenerate', async () => {
    renderMenu({ onGenerate: undefined })
    open()
    await item('import')
    expect(screen.queryByTestId('rm-item-generate')).toBeNull()
  })

  it('greys the quota-bound entries with their reason, import stays active', async () => {
    renderMenu({ quotaReason: 'Quota épuisé.', deriveFrom: [groupA] })
    offerFetch.mockResolvedValue(offer())
    open()
    expect(isDisabled(await item('generate'))).toBe(true)
    expect(screen.getByText('Quota épuisé.')).toBeTruthy()
    expect(isDisabled(screen.getByTestId('rm-item-draw'))).toBe(true)
    expect(isDisabled(screen.getByTestId('rm-item-import'))).toBe(false)
    expect(isDisabled(await item('derive-0'))).toBe(true)
  })

  it('lists same-as sources and reports the choice', async () => {
    const h = renderMenu({ sameAs: [groupA, groupB] })
    open()
    const first = await item('same-0')
    expect(first.textContent).toContain('60')
    fireEvent.click(first)
    expect(h.onSameAs).toHaveBeenCalledWith(groupA)
  })

  it('asks for offers only once opened, and lists the derivable ones', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((resolve) => (release = resolve))
    offerFetch.mockImplementation((slug: string) =>
      gate.then(() =>
        slug === 'a'
          ? offer()
          : slug === 'b'
            ? offer({ available: false, operations: [], unavailableReason: 'NOT_READY' })
            : offer({ operations: ['MOVE_END'] })
      )
    )
    const groupC: RouteMenuSource = { key: '2', label: 'Groupe C', routeSlug: 'c' }
    const h = renderMenu({ deriveFrom: [groupA, groupB, groupC] })
    expect(offerFetch).not.toHaveBeenCalled()
    open()
    expect(await item('derive-loading')).toBeTruthy()
    release()
    fireEvent.click(await item('derive-0'))
    expect(offerFetch).toHaveBeenCalledTimes(3)
    expect(h.onDerive).toHaveBeenCalledWith(groupA, offer())
    // Greyed, with the reason (WEB-241): still being analysed, or no distance within bounds
    open()
    const notReady = await item('derive-1')
    expect(isDisabled(notReady)).toBe(true)
    expect(notReady.textContent).toContain('En cours d')
    const noResize = screen.getByTestId('rm-item-derive-2')
    expect(isDisabled(noResize)).toBe(true)
    expect(noResize.textContent).toContain('Sa distance ne peut pas changer')
    fireEvent.click(notReady)
    expect(h.onDerive).toHaveBeenCalledTimes(1)
  })

  it('drops the section when no source can be retouched at all', async () => {
    offerFetch.mockResolvedValue(
      offer({ available: false, operations: [], unavailableReason: 'UNSUPPORTED' })
    )
    renderMenu({ deriveFrom: [groupA] })
    open()
    await item('import')
    await waitFor(() => expect(screen.queryByText('Dérivé de')).toBeNull())
  })
})

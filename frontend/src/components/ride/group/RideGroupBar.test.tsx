import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { RideDto, RideGroupDto } from '@/api/dto'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})

import { RideGroupBar } from './RideGroupBar'

const group = (id: string, overrides: Partial<RideGroupDto> = {}) =>
  ({
    id,
    name: id === 'a' ? 'Les Rapides' : 'B',
    startAt: '2026-10-08T06:45:00Z',
    countParticipants: 3,
    registered: false,
    ...overrides,
  }) as unknown as RideGroupDto

function renderBar(
  groups: RideGroupDto[],
  props: Partial<React.ComponentProps<typeof RideGroupBar>> = {}
) {
  const registeredGroupId = groups.find((g) => g.registered)?.id
  const ride = { slug: 'sortie', timezone: 'UTC', groups, registeredGroupId } as unknown as RideDto
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <RideGroupBar
            ride={ride}
            shownId={undefined}
            allTo="/sortie?vue=tous"
            groupTo={(id) => `/sortie/groupes/${id}`}
            onGroupUrl={false}
            trackStrokeOf={() => undefined}
            {...props}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('RideGroupBar (WEB-310)', () => {
  afterEach(cleanup)

  it('centres the chosen group again when a registration moves it in the row', () => {
    const groups = [group('a'), group('b'), group('c')]
    const { rerender } = renderBar(groups, { shownId: 'c' })
    const nav = screen.getByRole('navigation')
    nav.scrollLeft = 0
    const spy = vi.spyOn(nav, 'scrollLeft', 'set')
    // The reader joins the group on screen: it moves right after « Tous », same group shown.
    const joined = [group('a'), group('b'), group('c', { registered: true })]
    const ride = {
      slug: 'sortie',
      timezone: 'UTC',
      groups: joined,
      registeredGroupId: 'c',
    } as unknown as RideDto
    rerender(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>
            <RideGroupBar
              ride={ride}
              shownId="c"
              allTo="/sortie?vue=tous"
              groupTo={(id) => `/sortie/groupes/${id}`}
              onGroupUrl={false}
              trackStrokeOf={() => undefined}
            />
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    expect(spy).toHaveBeenCalled()
  })

  it("puts the reader's group right after « Tous »", () => {
    renderBar([group('a'), group('b', { registered: true })])
    const links = within(screen.getByRole('navigation')).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/sortie?vue=tous',
      '/sortie/groupes/b',
      '/sortie/groupes/a',
    ])
  })

  it('is a labelled nav of real links: « Tous », then one per group, in the ride order', () => {
    renderBar([group('a'), group('b')])
    const nav = screen.getByRole('navigation', { name: 'Groupes de la sortie' })
    const links = within(nav).getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/sortie?vue=tous',
      '/sortie/groupes/a',
      '/sortie/groupes/b',
    ])
    expect(links[0].textContent).toContain('Tous')
    expect(links[0].textContent).toMatch(/2\s+groupes/)
    expect(links[1].textContent).toContain('Les Rapides')
    // A bare letter reads as « Groupe B »
    expect(links[2].textContent).toContain('Groupe B')
  })

  it('marks « Tous » current without a shown group, the group otherwise', () => {
    renderBar([group('a'), group('b')])
    expect(screen.getByTestId('group-bar-all').getAttribute('aria-current')).toBe('true')
    cleanup()
    renderBar([group('a'), group('b')], { shownId: 'b' })
    expect(screen.getByTestId('group-bar-all').getAttribute('aria-current')).toBeNull()
    const items = screen.getAllByTestId('group-bar-item')
    expect(items[0].getAttribute('aria-current')).toBeNull()
    expect(items[1].getAttribute('aria-current')).toBe('true')
  })

  it("badges the reader's group, and says the time and the distance when it has one", () => {
    renderBar([group('a', { registered: true, distance: 64_000 }), group('b')])
    const [first, second] = screen.getAllByTestId('group-bar-item')
    expect(first.textContent).toContain("J'y vais")
    expect(first.textContent).toContain('06:45')
    expect(first.textContent).toMatch(/64,0\s+km/)
    expect(second.textContent).not.toContain("J'y vais")
    expect(second.textContent).toContain('06:45')
    expect(second.textContent).not.toMatch(/km/)
  })

  it('names no person and shows a trace colour only where the page gives one', () => {
    renderBar([group('a'), group('b')], {
      trackStrokeOf: (id) => (id === 'a' ? { color: '#123456', dashed: false } : undefined),
    })
    const [first, second] = screen.getAllByTestId('group-bar-item')
    expect(first.querySelector('[data-trace-swatch="bar"]')).not.toBeNull()
    expect(second.querySelector('[data-trace-swatch]')).toBeNull()
  })
})

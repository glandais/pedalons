import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { paths } from '@/config/paths'
import type { RideDto, RideGroupDto, RouteDetailDto } from '@/api/dto'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})

import { ChildClimbsTable } from './ChildClimbsTable'

afterEach(cleanup)

const climb = (n: number, extra: object = {}) => ({
  startDistance: n * 10_000,
  endDistance: n * 10_000 + 2000,
  elevationGain: 100,
  averageGradient: 5,
  ...extra,
})
const route = (slug: string, name: string, climbs: object[]) =>
  ({
    slug,
    name,
    distance: 92_000,
    elevationGain: 1600,
    tracks: [{ line: { coordinates: [] }, climbs }],
  }) as unknown as RouteDetailDto
const g = (id: string, name: string, routeSlug?: string) =>
  ({ id, name, routeSlug }) as RideGroupDto
const ride = (groups: RideGroupDto[]) => ({ groups }) as unknown as RideDto

function show(groups: RideGroupDto[], routes: RouteDetailDto[]) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <ChildClimbsTable
            ride={ride(groups)}
            routesBySlug={new Map(routes.map((r) => [r.slug, r]))}
            teamSlug="np"
            groupTo={(id) => `/equipes/np/sorties/s/groupes/${id}?color=grade`}
            trackStrokeOf={() => ({ color: '#123456', dashed: false })}
          />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('ChildClimbsTable (WEB-340)', () => {
  it('heads a column with its groups, its route and its figures', () => {
    show(
      [g('a', 'Chill', 'x'), g('b', 'Rapides', 'y'), g('c', 'Balade', 'x')],
      [
        route('x', 'Boucle', [climb(1, { name: 'Col des Essais' }), climb(2), climb(3), climb(4)]),
        route('y', 'Col', [climb(1, { name: 'Col des Essais' })]),
      ]
    )
    const columns = screen.getAllByTestId('ride-climbs-column')
    expect(columns).toHaveLength(2)
    const first = within(columns[0])
    expect(first.getByRole('heading', { level: 3 }).textContent).toBe('Chill · Balade')
    expect(first.getByRole('link', { name: 'Boucle' }).getAttribute('href')).toBe(
      paths.route('np', 'x')
    )
    expect(columns[0].textContent?.replace(/\s/g, ' ')).toContain('92,0 km · 1 600 m · 4 montées')
    // The pass the two routes take is in each
    expect(screen.getAllByText('Col des Essais')).toHaveLength(2)
  })

  it('opens the group on the climb, keeping the colour', () => {
    show([g('a', 'Chill', 'x')], [route('x', 'Boucle', [climb(1), climb(2)])])
    const links = screen.getAllByTestId('child-climb-link')
    expect(links[1].getAttribute('href')).toBe(
      '/equipes/np/sorties/s/groupes/a?color=grade&montee=2'
    )
  })

  it('says « Pas de parcours » and « Aucune montée »', () => {
    show(
      [g('a', 'Chill', 'x'), g('b', 'Seuls'), g('c', 'Plat', 'y')],
      [route('x', 'Boucle', [climb(1)]), route('y', 'Plat', [])]
    )
    expect(screen.getByTestId('ride-climbs-no-route').textContent).toBe('Pas de parcours')
    expect(screen.getByTestId('ride-climbs-none').textContent).toBe('Aucune montée')
  })

  it('is nothing when no route has a climb', () => {
    show([g('a', 'Chill', 'x'), g('b', 'Seuls')], [route('x', 'Boucle', [])])
    expect(screen.queryByTestId('ride-climbs-overview')).toBeNull()
  })
})

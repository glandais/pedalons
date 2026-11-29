import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AdminTeamDto } from '@/api/dto'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('@/components/admin/AdminLayout', () => ({
  AdminLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}))

const seen = vi.hoisted(() => ({ filters: [] as Array<Record<string, unknown>> }))
const teams = vi.hoisted(() => ({ list: [] as unknown[] }))

vi.mock('@/api/endpoints/admin-domains/admin-domains', () => ({
  useListDomains: () => ({ data: { domains: [{ id: 'd1', name: 'pedalons.test' }] } }),
}))
vi.mock('@/api/endpoints/admin-teams/admin-teams', () => ({
  useAdminToggleTeamDeleted: () => ({ mutate: vi.fn(), isPending: false }),
  getAdminListTeamsQueryKey: () => ['admin-teams'],
}))
vi.mock('./adminTeamsData', () => ({
  ADMIN_DOMAIN_FILTER_PARAMS: { page: 0, size: 100 },
  useAdminTeamsData: (filters: Record<string, unknown>) => {
    seen.filters.push(filters)
    return { data: { teams: teams.list, total: teams.list.length }, isLoading: false, error: null }
  },
}))

import { AdminTeamsPage } from './AdminTeamsPage'

const adminTeam = (id: string, name: string, tier: 'FREE' | 'UNLOCKED'): AdminTeamDto =>
  ({
    id,
    name,
    slug: name.toLowerCase(),
    domainName: 'pedalons.test',
    visibility: 'PUBLIC',
    tier,
    memberCount: 3,
    deleted: false,
  }) as unknown as AdminTeamDto

function Search() {
  return <div data-testid="search">{useLocation().search}</div>
}

function renderPage(entry = '/admin/teams') {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <MemoryRouter initialEntries={[entry]}>
          <AdminTeamsPage />
          <Search />
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

// The plan dropdown's input (the label « Offre » is also a column header).
const tierSelect = () =>
  screen.getAllByLabelText('Offre').find((e) => e.tagName === 'INPUT') as HTMLInputElement

const lastFilters = () => seen.filters[seen.filters.length - 1]

/** The platform admin's team list filters on the plan, to find the free team to unlock (docs/LEDGER_*.md BILL-10, WEB-228). */
describe('AdminTeamsPage tier filter', () => {
  beforeEach(() => {
    seen.filters = []
    teams.list = [adminTeam('t1', 'Alpha', 'FREE'), adminTeam('t2', 'Bravo', 'UNLOCKED')]
  })
  afterEach(cleanup)

  it('asks for every plan by default, and shows each team with its plan', () => {
    renderPage()
    expect(lastFilters().tier).toBeUndefined()
    const rows = screen.getAllByRole('row')
    expect(within(rows[1]).getByText('Essentielle')).toBeInTheDocument()
    expect(within(rows[2]).getByText('Illimitée')).toBeInTheDocument()
  })

  it('reads the plan from the URL', () => {
    renderPage('/admin/teams?tier=FREE')
    expect(lastFilters().tier).toBe('FREE')
    expect(tierSelect()).toHaveValue('Essentielle')
  })

  it('ignores a plan the contract does not know', () => {
    renderPage('/admin/teams?tier=PLATINUM')
    expect(lastFilters().tier).toBeUndefined()
  })

  it('offers both plans, and choosing one puts it in the URL and in the query', async () => {
    renderPage()
    fireEvent.click(tierSelect())
    expect(
      await screen.findByRole('option', { name: 'Essentielle', hidden: true })
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('option', { name: 'Illimitée', hidden: true }))
    expect(lastFilters().tier).toBe('UNLOCKED')
    expect(screen.getByTestId('search').textContent).toContain('tier=UNLOCKED')
  })

  it('picking the chosen plan again goes back to every plan', async () => {
    renderPage('/admin/teams?tier=FREE')
    fireEvent.click(tierSelect())
    fireEvent.click(await screen.findByRole('option', { name: 'Essentielle', hidden: true }))
    expect(lastFilters().tier).toBeUndefined()
    expect(screen.getByTestId('search').textContent).not.toContain('tier=')
  })
})

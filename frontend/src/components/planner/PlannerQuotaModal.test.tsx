import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { PlannerQuotaDetails } from '@/api/dto'
import { paths } from '@/config/paths'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

import { PlannerQuotaModal } from './PlannerQuotaModal'

afterEach(cleanup)

const refusal = (scope: PlannerQuotaDetails['scope']): PlannerQuotaDetails => ({
  type: 'PLANNER_QUOTA_REACHED',
  scope,
  limit: scope === 'TEAM' ? 20 : 10,
  current: scope === 'TEAM' ? 20 : 10,
  resetsOn: '2026-12-01',
  teamName: scope === 'TEAM' ? 'Les Copains' : undefined,
})

const renderModal = (details: PlannerQuotaDetails, canContact: boolean) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <MemoryRouter>
          <PlannerQuotaModal refusal={details} canContact={canContact} onClose={() => {}} />
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )

describe('PlannerQuotaModal, the contact link (WEB-227)', () => {
  it('links a person who administers the team to the support page', () => {
    renderModal(refusal('TEAM'), true)
    expect(screen.getByText('planner.quota.teamLift')).toBeTruthy()
    const link = screen.getByRole('link', { name: 'planner.quota.contact' })
    expect(link.getAttribute('href')).toBe(paths.support())
  })

  it('offers no link to a member', () => {
    renderModal(refusal('TEAM'), false)
    expect(screen.queryByRole('link', { name: 'planner.quota.contact' })).toBeNull()
  })

  it('offers no link for the personal quota, which joining a team lifts', () => {
    renderModal(refusal('PERSONAL'), true)
    expect(screen.getByText('planner.quota.personalLift')).toBeTruthy()
    expect(screen.queryByRole('link', { name: 'planner.quota.contact' })).toBeNull()
  })
})

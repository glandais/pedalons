import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import { TeamTier } from '@/api/dto'
import { paths } from '@/config/paths'
import { frenchT } from '@/test/frenchT'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
}))

import { TeamPlanSummary, type TeamPlan } from './TeamPlanSummary'

const show = (plan: TeamPlan) =>
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <TeamPlanSummary plan={plan} />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
const contact = () => screen.queryByRole('link', { name: 'Pour aller au-delà, contactez-nous.' })

afterEach(cleanup)

describe('TeamPlanSummary (docs/LEDGER_*.md WEB-414)', () => {
  it('Essentielle with room left: the count, and the way to the support', () => {
    show({ tier: TeamTier.FREE, memberCount: 24, memberLimit: 25 })
    expect(
      screen.getByRole('heading', { name: 'Offre : Essentielle, 24 / 25 membres' })
    ).toBeInTheDocument()
    expect(contact()).toHaveAttribute('href', paths.support())
    expect(screen.queryByText(/Équipe complète/)).toBeNull()
  })

  it.each([
    [25, /Équipe complète : 25 membres/],
    [30, /elle dépasse la limite de 25 membres/],
  ])('Essentielle with %i members: says why nobody more comes in, one link', (count, message) => {
    show({ tier: TeamTier.FREE, memberCount: count, memberLimit: 25 })
    expect(
      screen.getByRole('heading', { name: `Offre : Essentielle, ${count} / 25 membres` })
    ).toBeInTheDocument()
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(contact()).toHaveAttribute('href', paths.support())
  })

  it('Illimitée: the count alone, no link', () => {
    show({ tier: TeamTier.UNLOCKED, memberCount: 42 })
    expect(
      screen.getByRole('heading', { name: 'Offre : Illimitée, 42 membres' })
    ).toBeInTheDocument()
    expect(contact()).toBeNull()
  })
})

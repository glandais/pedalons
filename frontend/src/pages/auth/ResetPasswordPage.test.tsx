import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, o?: { site?: string }) => (o?.site ? `${key}:${o.site}` : key),
    i18n: { language: 'fr' },
  }),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('../../store/authStore', () => ({ useAuthStore: () => ({}) }))

const mocks = vi.hoisted(() => ({ restart: vi.fn() }))
vi.mock('@/api/endpoints/authentication/authentication', async () => {
  const { useQuery } = await import('@tanstack/react-query')
  return {
    resetPassword: vi.fn(),
    useRestartOnTeamSite: (params: unknown, options: { query?: { enabled?: boolean } }) =>
      useQuery({
        queryKey: ['restart', params],
        queryFn: () => mocks.restart(params),
        enabled: options.query?.enabled,
        retry: false,
      }),
  }
})

import { ResetPasswordPage } from './ResetPasswordPage'

const SITE = 'alias%3A0kx2a3b4c5d6e'
const START = 'https://club.example/api/auth/central/start?next=%2F&mode=forgot'

function renderAt(search: string) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/reset-password${search}`]}>
          <ResetPasswordPage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('ResetPasswordPage, a dead link from a team site (docs/LEDGER_*.md API-291)', () => {
  beforeEach(() => {
    mocks.restart.mockReset().mockResolvedValue({ siteName: 'Club Exemple', url: START })
  })
  afterEach(cleanup)

  it('offers a new link on the team site, in forgot mode, the main site kept as an option', async () => {
    renderAt(`?site=${SITE}`)
    const button = await screen.findByTestId('restart-on-team-site')
    expect(button.getAttribute('href')).toBe(START)
    expect(button.textContent).toBe('auth.resetPassword.error.requestNewOnSite:Club Exemple')
    expect(mocks.restart).toHaveBeenCalledWith({ site: 'alias:0kx2a3b4c5d6e', mode: 'forgot' })
    expect(screen.getByText('auth.resetPassword.error.requestNew')).toBeTruthy()
  })

  it('without a site hint: no call, the usual button only', () => {
    renderAt('')
    expect(mocks.restart).not.toHaveBeenCalled()
    expect(screen.queryByTestId('restart-on-team-site')).toBeNull()
    expect(screen.getByText('auth.resetPassword.error.requestNew')).toBeTruthy()
  })

  it('a malformed hint is not sent', () => {
    renderAt('?site=https%3A%2F%2Fevil.example')
    expect(mocks.restart).not.toHaveBeenCalled()
  })

  it('a site no longer usable (404): the usual button only, no error shown', async () => {
    mocks.restart.mockRejectedValue(new Error('404'))
    renderAt(`?site=${SITE}`)
    await vi.waitFor(() => expect(mocks.restart).toHaveBeenCalled())
    expect(screen.queryByTestId('restart-on-team-site')).toBeNull()
    expect(screen.getByText('auth.resetPassword.error.requestNew')).toBeTruthy()
  })

  it('a live link (a token) asks nothing before the reset fails', () => {
    renderAt(`?token=T&site=${SITE}`)
    expect(mocks.restart).not.toHaveBeenCalled()
    expect(screen.getByText('auth.resetPassword.submit')).toBeTruthy()
  })
})

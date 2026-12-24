import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, o?: { site?: string }) => (o?.site ? `${key}:${o.site}` : key),
    i18n: { language: 'fr' },
  }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}))
const auth = vi.hoisted(() => ({ isAuthenticated: false }))
vi.mock('@/store/authStore', () => ({
  useAuthStore: Object.assign(
    () => ({
      isAuthenticated: auth.isAuthenticated,
      user: null,
      setAccessToken: vi.fn(),
      setUser: vi.fn(),
    }),
    { getState: () => ({ isAuthenticated: auth.isAuthenticated }) }
  ),
}))
vi.mock('@/components/team/useAcceptPendingInvitation', () => ({
  useAcceptPendingInvitation: () => ({ acceptInvitation: vi.fn(), isPending: false }),
}))
vi.mock('@/api/endpoints/invitations/invitations', () => ({ listMyInvitations: vi.fn() }))

const mocks = vi.hoisted(() => ({
  restart: vi.fn(),
  preview: vi.fn(),
  activate: vi.fn(),
  confirmChange: vi.fn(),
  refresh: vi.fn(),
}))
vi.mock('@/api/endpoints/authentication/authentication', async () => {
  const { useQuery } = await import('@tanstack/react-query')
  return {
    activateAccount: (...args: unknown[]) => mocks.activate(...args),
    confirmEmailChange: (...args: unknown[]) => mocks.confirmChange(...args),
    refresh: (...args: unknown[]) => mocks.refresh(...args),
    previewEmailLink: (...args: unknown[]) => mocks.preview(...args),
    useRestartOnTeamSite: (params: unknown, options: { query?: { enabled?: boolean } }) =>
      useQuery({
        queryKey: ['restart', params],
        queryFn: () => mocks.restart(params),
        enabled: options.query?.enabled,
        retry: false,
      }),
  }
})

import { VerifyEmailPage } from './VerifyEmailPage'
import { listMyInvitations } from '@/api/endpoints/invitations/invitations'
import { useMemoryStorage } from '@/test/memoryStorage'
import { savePendingJoinLink } from '@/lib/pendingJoinLink'

const SITE = 'alias%3A0kx2a3b4c5d6e'
const START = 'https://club.example/api/auth/central/start?next=%2F'

const apiError = (status: number, code: string) =>
  Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { code } } })

function renderAt(search: string) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/verify-email${search}`]}>
          <VerifyEmailPage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

describe('VerifyEmailPage, a dead link from a team site (docs/LEDGER_*.md API-291)', () => {
  beforeEach(() => {
    mocks.restart.mockReset().mockResolvedValue({ siteName: 'Club Exemple', url: START })
    mocks.preview.mockReset().mockRejectedValue(apiError(400, 'TOKEN_INVALID'))
  })
  afterEach(cleanup)

  it('a dead sign-up link offers to sign up again on the team site', async () => {
    renderAt(`?token=T&site=${SITE}`)
    const button = await screen.findByTestId('restart-on-team-site')
    expect(button.getAttribute('href')).toBe(START)
    expect(button.textContent).toBe('auth.verifyEmail.error.signUpOnSite:Club Exemple')
    expect(mocks.restart).toHaveBeenCalledWith({ site: 'alias:0kx2a3b4c5d6e', mode: 'register' })
    expect(screen.getByText('auth.verifyEmail.success.login')).toBeTruthy()
  })

  it('an address already taken offers to sign in on the team site, no mode', async () => {
    mocks.preview.mockRejectedValue(apiError(400, 'EMAIL_ALREADY_EXISTS'))
    renderAt(`?token=T&site=${SITE}`)
    const button = await screen.findByTestId('restart-on-team-site')
    expect(button.textContent).toBe('auth.verifyEmail.error.signInOnSite:Club Exemple')
    expect(mocks.restart).toHaveBeenCalledWith({ site: 'alias:0kx2a3b4c5d6e' })
  })

  it('without a site hint: no call, the sign-in of the main site only', async () => {
    renderAt('?token=T')
    await screen.findByText('auth.verifyEmail.error.title')
    expect(mocks.restart).not.toHaveBeenCalled()
    expect(screen.queryByTestId('restart-on-team-site')).toBeNull()
  })

  it('a failure that says nothing of the link (5xx): never offers to start again', async () => {
    mocks.preview.mockRejectedValue(apiError(500, 'INTERNAL_ERROR'))
    renderAt(`?token=T&site=${SITE}`)
    await screen.findByText('auth.verifyEmail.error.title')
    expect(mocks.restart).not.toHaveBeenCalled()
    expect(screen.queryByTestId('restart-on-team-site')).toBeNull()
  })

  it.each([
    { code: 'TOKEN_INVALID', status: 400, offered: true },
    { code: 'INTERNAL_ERROR', status: 500, offered: false },
  ])('an activation refused with $code: start again offered, $offered', async (failure) => {
    mocks.preview.mockResolvedValue({ kind: 'SIGN_UP', email: 'lea@example.fr' })
    mocks.activate.mockRejectedValue(apiError(failure.status, failure.code))
    renderAt(`?token=T&site=${SITE}`)
    const button = await screen.findByRole('button', { name: 'auth.verifyEmail.activate.button' })
    fireEvent.change(screen.getByLabelText('auth.form.password'), {
      target: { value: 'motdepasse' },
    })
    fireEvent.change(screen.getByLabelText('auth.form.confirmPassword'), {
      target: { value: 'motdepasse' },
    })
    fireEvent.click(button)
    await screen.findByText('auth.verifyEmail.error.title')
    if (failure.offered) await screen.findByTestId('restart-on-team-site')
    expect(mocks.restart).toHaveBeenCalledTimes(failure.offered ? 1 : 0)
  })

  it('an activation whose address was taken meanwhile offers to sign in (API-327)', async () => {
    mocks.preview.mockResolvedValue({ kind: 'SIGN_UP', email: 'lea@example.fr' })
    mocks.activate.mockRejectedValue(apiError(409, 'EMAIL_ALREADY_EXISTS'))
    renderAt(`?token=T&site=${SITE}`)
    const submit = await screen.findByRole('button', { name: 'auth.verifyEmail.activate.button' })
    for (const label of ['auth.form.password', 'auth.form.confirmPassword']) {
      fireEvent.change(screen.getByLabelText(label), { target: { value: 'motdepasse' } })
    }
    fireEvent.click(submit)
    await screen.findByText('auth.verifyEmail.emailChanged.taken')
    const button = await screen.findByTestId('restart-on-team-site')
    expect(button.textContent).toBe('auth.verifyEmail.error.signInOnSite:Club Exemple')
  })

  it('a live sign-up link asks nothing', async () => {
    mocks.preview.mockResolvedValue({ kind: 'SIGN_UP', email: 'lea@example.fr' })
    renderAt(`?token=T&site=${SITE}`)
    await screen.findByText('auth.verifyEmail.activate.button')
    expect(mocks.restart).not.toHaveBeenCalled()
  })

  it('a site no longer usable: the sign-in of the main site only', async () => {
    mocks.restart.mockRejectedValue(new Error('404'))
    renderAt(`?token=T&site=${SITE}`)
    await vi.waitFor(() => expect(mocks.restart).toHaveBeenCalled())
    expect(screen.queryByTestId('restart-on-team-site')).toBeNull()
    expect(screen.getByText('auth.verifyEmail.success.login')).toBeTruthy()
  })
})

describe('VerifyEmailPage, an address change (docs/LEDGER_*.md WEB-59, WEB-374)', () => {
  beforeEach(() => {
    mocks.preview.mockReset().mockResolvedValue({ kind: 'EMAIL_CHANGE', email: 'lea@example.fr' })
    mocks.confirmChange.mockReset().mockResolvedValue(undefined)
    mocks.refresh.mockReset()
  })
  afterEach(() => {
    auth.isAuthenticated = false
    cleanup()
  })

  it('stays a success when the signed-in session cannot be refreshed afterwards', async () => {
    auth.isAuthenticated = true
    mocks.refresh.mockRejectedValue(apiError(500, 'INTERNAL_ERROR'))
    renderAt('?token=T')
    await screen.findByText('auth.verifyEmail.emailChanged.title')
    expect(mocks.confirmChange).toHaveBeenCalledOnce()
    expect(mocks.refresh).toHaveBeenCalledOnce()
    expect(screen.queryByText('auth.verifyEmail.error.title')).toBeNull()
  })

  it('asks for no new session when nobody is signed in', async () => {
    renderAt('?token=T')
    await screen.findByText('auth.verifyEmail.emailChanged.title')
    expect(mocks.refresh).not.toHaveBeenCalled()
  })
})

describe('VerifyEmailPage, a team link kept across the sign-up (API-340)', () => {
  const TOKEN = 'a'.repeat(43)

  let restore: () => void
  beforeEach(() => {
    restore = useMemoryStorage()
    mocks.preview.mockReset().mockResolvedValue({ kind: 'SIGN_UP', email: 'a@example.org' })
    mocks.activate.mockReset().mockResolvedValue({})
    vi.mocked(listMyInvitations).mockReset().mockResolvedValue({ invitations: [] })
  })
  afterEach(() => {
    cleanup()
    restore()
  })

  const activate = async () => {
    renderAt('?token=T')
    await screen.findByText('auth.verifyEmail.activate.button')
    for (const field of document.querySelectorAll('input[type="password"]')) {
      fireEvent.change(field, { target: { value: 'a-password' } })
    }
    fireEvent.click(screen.getByRole('button', { name: 'auth.verifyEmail.activate.button' }))
  }

  it('leads back to the join page', async () => {
    savePendingJoinLink(TOKEN)
    await activate()
    await waitFor(() => expect(localStorage.getItem('pendingTeamJoinLink')).toBeNull())
    expect(screen.queryByText('auth.verifyEmail.success.title')).toBeNull()
  })

  it('lets the e-mail invitations come first', async () => {
    vi.mocked(listMyInvitations).mockResolvedValue({
      invitations: [{ id: '1', inviterName: 'C', team: { name: 'T' } }],
    } as never)
    savePendingJoinLink(TOKEN)
    await activate()
    await screen.findByText('auth.verifyEmail.invited.title')
    expect(localStorage.getItem('pendingTeamJoinLink')).toContain(TOKEN)
  })

  it('ends as before with no link kept', async () => {
    await activate()
    await screen.findByText('auth.verifyEmail.success.title')
  })
})

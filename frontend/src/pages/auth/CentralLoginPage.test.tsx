import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
  Trans: ({ i18nKey }: { i18nKey: string }) => i18nKey,
}))

const mocks = vi.hoisted(() => ({
  isAuthenticated: false,
  isLoading: false,
  read: vi.fn(),
  authorize: vi.fn(),
  logout: vi.fn(),
  signedIn: undefined as undefined | (() => void),
}))
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    isAuthenticated: mocks.isAuthenticated,
    isLoading: mocks.isLoading,
    user: mocks.isAuthenticated ? { displayName: 'Léa', email: 'lea@example.fr' } : null,
  }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/store/authStore', () => ({
  useAuthStore: Object.assign(() => ({}), { getState: () => ({ logout: mocks.logout }) }),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/components/auth/LoginForm', () => ({
  LoginForm: (props: {
    onSignedIn?: () => void
    centralReturn?: unknown
    forgotPasswordTo?: string
  }) => {
    mocks.signedIn = props.onSignedIn
    return (
      <div data-testid="form" data-forgot={props.forgotPasswordTo}>
        {JSON.stringify(props.centralReturn)}
      </div>
    )
  },
}))
vi.mock('@/api/endpoints/authentication/authentication', async () => {
  const { useQuery, useMutation } = await import('@tanstack/react-query')
  return {
    useCentralSignInRequest: (params: unknown, options: { query?: { enabled?: boolean } }) =>
      useQuery({
        queryKey: ['central', params],
        queryFn: () => mocks.read(params),
        enabled: options.query?.enabled,
        retry: false,
      }),
    useAuthorizeCentralSignIn: (options: {
      mutation: { onSuccess: (d: { redirectUri: string }) => void; onError: (e: unknown) => void }
    }) =>
      useMutation({
        mutationFn: (v: unknown) => mocks.authorize(v),
        onSuccess: options.mutation.onSuccess,
        onError: options.mutation.onError,
      }),
  }
})

import { CentralLoginPage } from './CentralLoginPage'

const S = 'A'.repeat(43)
const C = 'b'.repeat(43)
const GOOD = `?client_id=alias%3A0kx2a3b4c5d6e&state=${S}&code_challenge=${C}&code_challenge_method=S256&next=%2Fsorties%2Fx`
const replace = vi.fn()
const original = window.location

function renderAt(search = GOOD) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/connexion/site${search}`]}>
          <CentralLoginPage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const apiError = (status: number, code: string) =>
  Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { code } } })

describe('CentralLoginPage (docs/LEDGER_*.md API-269, WEB-317)', () => {
  beforeEach(() => {
    replace.mockReset()
    mocks.isAuthenticated = false
    mocks.isLoading = false
    mocks.read.mockReset().mockResolvedValue({
      siteName: 'Club Exemple',
      siteHost: 'club.example',
      cancelUri: 'https://club.example/api/auth/central/callback?error=access_denied&state=S',
    })
    mocks.authorize
      .mockReset()
      .mockResolvedValue({ redirectUri: 'https://club.example/api/auth/central/callback?code=K' })
    mocks.logout.mockReset()
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...original, replace },
    })
  })
  afterEach(() => {
    cleanup()
    Object.defineProperty(window, 'location', { configurable: true, value: original })
  })

  it('mode=forgot: straight to the forgotten-password form, the context without its mode (API-291)', async () => {
    function Where() {
      const location = useLocation()
      return <div data-testid="where">{location.pathname + location.search}</div>
    }
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={[`/connexion/site${GOOD}&mode=forgot`]}>
            <Routes>
              <Route path="/connexion/site" element={<CentralLoginPage />} />
              <Route path="*" element={<Where />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )
    const where = (await screen.findByTestId('where')).textContent ?? ''
    expect(where).not.toContain('/connexion/site')
    expect(where).toContain('client_id=alias%3A0kx2a3b4c5d6e')
    expect(where).not.toContain('mode=')
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it('mode=forgot, signed in here: « Continuer », never the form closed to a member (API-291)', async () => {
    mocks.isAuthenticated = true
    renderAt(`${GOOD}&mode=forgot`)
    await screen.findByTestId('central-login-confirm')
    fireEvent.click(screen.getByRole('button', { name: 'auth.central.continueAs' }))
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('https://club.example/api/auth/central/callback?code=K')
    )
  })

  it('mode=forgot, « Utiliser un autre compte »: back to the sign-in form, without the mode (API-291)', async () => {
    mocks.isAuthenticated = true
    renderAt(`${GOOD}&mode=forgot`)
    fireEvent.click(await screen.findByRole('button', { name: 'auth.central.otherAccount' }))
    expect(mocks.logout).toHaveBeenCalledWith({ redirectTo: `/connexion/site${GOOD}` })
  })

  it('mode=forgot: waits to know the session before choosing (API-291)', () => {
    mocks.isLoading = true
    renderAt(`${GOOD}&mode=forgot`)
    expect(screen.queryByTestId('central-login-confirm')).toBeNull()
    expect(document.querySelector('.mantine-Loader-root')).toBeTruthy()
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it('without a context: the link is no longer valid, nothing is read', () => {
    renderAt('')
    expect(screen.getByTestId('central-login-invalid')).toBeTruthy()
    expect(mocks.read).not.toHaveBeenCalled()
  })

  it('an invalid request (400): the link is no longer valid', async () => {
    mocks.read.mockRejectedValue(apiError(400, 'CENTRAL_SIGN_IN_INVALID'))
    renderAt()
    await screen.findByTestId('central-login-invalid')
  })

  it('another failure: a retry button', async () => {
    mocks.read.mockRejectedValue(apiError(500, 'INTERNAL_ERROR'))
    renderAt()
    await screen.findByTestId('central-login-load-failed')
    expect(screen.getByRole('button', { name: 'auth.central.retry' })).toBeTruthy()
  })

  it('anonymous: the sign-in form, with the context for the e-mailed links', async () => {
    renderAt()
    const form = await screen.findByTestId('form')
    expect(form.textContent).toContain('alias:0kx2a3b4c5d6e')
    expect(form.getAttribute('data-forgot')).toContain('client_id=alias')
    expect(mocks.authorize).not.toHaveBeenCalled()
  })

  it('a form sign-in asks for the code without another click, then follows the redirect', async () => {
    renderAt()
    await screen.findByTestId('form')
    mocks.signedIn?.()
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('https://club.example/api/auth/central/callback?code=K')
    )
    expect(mocks.authorize.mock.calls[0][0]).toEqual({
      data: {
        clientId: 'alias:0kx2a3b4c5d6e',
        state: S,
        codeChallenge: C,
        codeChallengeMethod: 'S256',
      },
    })
  })

  describe('already signed in', () => {
    beforeEach(() => {
      mocks.isAuthenticated = true
    })

    it('asks for a click, and asks for nothing before it', async () => {
      renderAt()
      await screen.findByTestId('central-login-confirm')
      expect(screen.getByText('lea@example.fr')).toBeTruthy()
      expect(mocks.authorize).not.toHaveBeenCalled()
      expect(replace).not.toHaveBeenCalled()
    })

    it('« Continuer en tant que » asks for the code and follows it', async () => {
      renderAt()
      fireEvent.click(await screen.findByRole('button', { name: 'auth.central.continueAs' }))
      await waitFor(() => expect(replace).toHaveBeenCalled())
      expect(mocks.authorize).toHaveBeenCalledTimes(1)
    })

    it('« Annuler » goes back to the team site, signed out', async () => {
      renderAt()
      fireEvent.click(await screen.findByRole('button', { name: 'auth.central.cancel' }))
      expect(replace).toHaveBeenCalledWith(
        'https://club.example/api/auth/central/callback?error=access_denied&state=S'
      )
      expect(mocks.authorize).not.toHaveBeenCalled()
    })

    it('« Utiliser un autre compte » signs out and comes back to the same URL', async () => {
      renderAt()
      fireEvent.click(await screen.findByRole('button', { name: 'auth.central.otherAccount' }))
      expect(mocks.logout).toHaveBeenCalledWith({ redirectTo: `/connexion/site${GOOD}` })
    })

    it('a refused code (400) turns the page into « lien plus valable »', async () => {
      mocks.authorize.mockRejectedValue(apiError(400, 'CENTRAL_SIGN_IN_INVALID'))
      renderAt()
      fireEvent.click(await screen.findByRole('button', { name: 'auth.central.continueAs' }))
      await screen.findByTestId('central-login-invalid')
    })
  })
})

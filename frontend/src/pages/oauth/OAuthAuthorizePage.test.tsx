import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import type { OAuthAuthorizationRequestDto } from '@/api/dto'
import { ErrorCode } from '@/api/dto'

// Keys, not wording: the assertions read which state shows.
vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) =>
      options
        ? `${key}(${Object.entries(options)
            .map(([name, value]) => `${name}=${String(value)}`)
            .join(',')})`
        : key,
    i18n: { language: 'fr' },
  }),
}))

const state = vi.hoisted(() => ({
  read: {} as {
    data?: unknown
    isError?: boolean
    error?: unknown
    refetch?: () => void
  },
  authorizeError: undefined as unknown,
  authorizeCalls: [] as unknown[],
}))

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { displayName: 'Léa' } }) }))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/api/endpoints/oauth/oauth', () => ({
  useOauthAuthorizationRequest: () => state.read,
  useOauthAuthorize: (options: { mutation: { onError: (error: unknown) => void } }) => ({
    isPending: false,
    mutate: (variables: unknown) => {
      state.authorizeCalls.push(variables)
      if (state.authorizeError) options.mutation.onError(state.authorizeError)
    },
  }),
}))

import { ApiClientError } from '@/lib/apiError'
import { OAuthAuthorizePage } from './OAuthAuthorizePage'

const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM'
const QUERY = `?response_type=code&client_id=pdl_0123&redirect_uri=${encodeURIComponent('https://app.example.org/cb')}&code_challenge=${CHALLENGE}&code_challenge_method=S256&state=s1`

const DESCRIPTION: OAuthAuthorizationRequestDto = {
  clientId: 'pdl_0123',
  applicationName: 'Carnet e2e',
  redirectUri: 'https://app.example.org/cb',
  redirectKind: 'HTTPS',
  scopes: [],
  denyRedirectUri:
    'https://app.example.org/cb?error=access_denied&state=s1&iss=https%3A%2F%2Fpedalons.fr',
}

function apiError(status: number, code: ErrorCode) {
  return new ApiClientError(status, { code, message: code } as never)
}

function renderPage(search = QUERY) {
  return render(
    <MantineProvider>
      <MemoryRouter initialEntries={[`/oauth/authorize${search}`]}>
        <OAuthAuthorizePage />
      </MemoryRouter>
    </MantineProvider>
  )
}

const assign = vi.fn()

beforeEach(() => {
  state.read = { data: undefined }
  state.authorizeError = undefined
  state.authorizeCalls = []
  assign.mockReset()
  vi.stubGlobal('location', { ...window.location, assign })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('OAuthAuthorizePage', () => {
  it('shows an invalid card, without reading anything, when the request is incomplete', () => {
    renderPage('')
    expect(screen.getByTestId('oauth-invalid')).toBeInTheDocument()
  })

  it('shows the loading card while the backend reads the request', () => {
    renderPage()
    expect(screen.getByTestId('oauth-loading')).toBeInTheDocument()
    expect(screen.queryByTestId('oauth-consent')).toBeNull()
  })

  it('names the registered application, never the client_id, and the address the server found', () => {
    state.read = { data: DESCRIPTION }
    renderPage()
    expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
    expect(screen.getByText(/application=Carnet e2e/)).toBeInTheDocument()
    expect(screen.getByText('https://app.example.org/cb')).toBeInTheDocument()
    expect(screen.queryByText('oauth.confirm.localApp')).toBeNull()
  })

  it('says a local application receives the code on this device', () => {
    state.read = { data: { ...DESCRIPTION, redirectKind: 'LOOPBACK' } }
    renderPage()
    expect(screen.getByText('oauth.confirm.localApp')).toBeInTheDocument()
  })

  it('sends a refusal where the server said, not where it can compute', () => {
    state.read = { data: DESCRIPTION }
    renderPage()
    fireEvent.click(screen.getByText('oauth.confirm.deny'))
    expect(assign).toHaveBeenCalledWith(DESCRIPTION.denyRedirectUri)
  })

  it.each([
    [ErrorCode.OAUTH_CLIENT_UNKNOWN, 'oauth-unknown-client'],
    [ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED, 'oauth-unregistered-redirect'],
  ])('shows %s in place', (code, testId) => {
    state.read = { isError: true, error: apiError(400, code) }
    renderPage()
    expect(screen.getByTestId(testId)).toBeInTheDocument()
  })

  it('shows a malformed request, according to the server, as invalid', () => {
    state.read = { isError: true, error: apiError(400, ErrorCode.BAD_REQUEST) }
    renderPage()
    expect(screen.getByTestId('oauth-invalid')).toBeInTheDocument()
  })

  it('offers to try again when the read failed for a reason that may pass', () => {
    const refetch = vi.fn()
    state.read = { isError: true, error: apiError(500, ErrorCode.INTERNAL_ERROR), refetch }
    renderPage()
    expect(screen.getByTestId('oauth-load-failed')).toBeInTheDocument()
    fireEvent.click(screen.getByText('oauth.errors.retry'))
    expect(refetch).toHaveBeenCalled()
  })

  it('switches to the unknown-client card when the client is deleted before « Autoriser »', () => {
    state.read = { data: DESCRIPTION }
    state.authorizeError = apiError(400, ErrorCode.OAUTH_CLIENT_UNKNOWN)
    renderPage()
    fireEvent.click(screen.getByText('oauth.confirm.authorize'))
    expect(screen.getByTestId('oauth-unknown-client')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
  })

  it('switches to the unregistered-address card when the address is removed before « Autoriser »', () => {
    state.read = { data: DESCRIPTION }
    state.authorizeError = apiError(400, ErrorCode.OAUTH_REDIRECT_URI_NOT_REGISTERED)
    renderPage()
    fireEvent.click(screen.getByText('oauth.confirm.authorize'))
    expect(screen.getByTestId('oauth-unregistered-redirect')).toBeInTheDocument()
  })
})

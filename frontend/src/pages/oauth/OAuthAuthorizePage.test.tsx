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
  authLoading: false,
  readParams: undefined as unknown,
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { displayName: 'Léa' },
    isAuthenticated: true,
    isLoading: state.authLoading,
  }),
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/components/common/LoadingSpinner', () => ({
  LoadingPage: () => <div data-testid="loading-page" />,
}))
vi.mock('@/api/endpoints/oauth/oauth', () => ({
  useOauthAuthorizationRequest: (params: unknown) => {
    state.readParams = params
    return state.read
  },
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
  scopes: ['OPENID', 'READ'],
  newScopes: ['OPENID', 'READ'],
  decision: 'ASK',
  denyRedirectUri:
    'https://app.example.org/cb?error=access_denied&state=s1&iss=https%3A%2F%2Fpedalons.fr',
  clientKind: 'REGISTERED',
  remembersConsent: true,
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
  state.authLoading = false
  state.readParams = undefined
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
    expect(screen.getByText(/^oauth.confirm.question\(application=Carnet e2e/)).toBeInTheDocument()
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
  it('lists the scopes in the order received and marks the new ones only when a consent exists', () => {
    state.read = {
      data: { ...DESCRIPTION, scopes: ['OPENID', 'READ', 'CONTENT'], newScopes: ['CONTENT'] },
    }
    renderPage()
    const lines = screen.getByTestId('oauth-scope-list').querySelectorAll('[data-scope]')
    expect(Array.from(lines).map((line) => line.getAttribute('data-scope'))).toEqual([
      'OPENID',
      'READ',
      'CONTENT',
    ])
    expect(screen.getAllByTestId('oauth-scope-new')).toHaveLength(1)
  })

  it('marks nothing new when no consent existed (every scope is new)', () => {
    state.read = { data: DESCRIPTION }
    renderPage()
    expect(screen.queryByTestId('oauth-scope-new')).toBeNull()
    expect(screen.queryByText(/tout ce que votre compte/)).toBeNull()
  })

  it('says a remembered consent is kept for an https address, not for a local one', () => {
    state.read = { data: DESCRIPTION }
    renderPage()
    expect(screen.getByText('oauth.confirm.remember(appName=Pédalons)')).toBeInTheDocument()
    cleanup()
    state.read = { data: { ...DESCRIPTION, redirectKind: 'LOOPBACK', remembersConsent: false } }
    renderPage()
    expect(screen.getByText('oauth.confirm.noRemember(appName=Pédalons)')).toBeInTheDocument()
  })

  it('warns that the built-in client runs on this computer, and remembers nothing', () => {
    state.read = {
      data: {
        ...DESCRIPTION,
        clientId: 'pedalons:mcp',
        applicationName: 'Pédalons MCP',
        redirectKind: 'LOOPBACK',
        clientKind: 'BUILTIN',
        remembersConsent: false,
      },
    }
    renderPage()
    expect(screen.getByText('oauth.confirm.builtin(appName=Pédalons)')).toBeInTheDocument()
    expect(screen.queryByText(/oauth.confirm.unverified/)).toBeNull()
    expect(screen.getByText('oauth.confirm.noRemember(appName=Pédalons)')).toBeInTheDocument()
  })

  const CIMD: OAuthAuthorizationRequestDto = {
    ...DESCRIPTION,
    clientId: 'https://client.example.org/oauth/client.json',
    applicationName: 'Assistant',
    redirectKind: 'HTTPS',
    clientKind: 'METADATA_DOCUMENT',
    remembersConsent: false,
    clientHost: 'client.example.org',
    redirectHost: 'client.example.org',
  }

  it('says a metadata-document client is described by its host, unvetted, and asks every time', () => {
    state.read = { data: CIMD }
    renderPage()
    expect(
      screen.getByText('oauth.confirm.metadataDocument(appName=Pédalons,host=client.example.org)')
    ).toBeInTheDocument()
    expect(
      screen.getByText('oauth.confirm.redirectHost(host=client.example.org)')
    ).toBeInTheDocument()
    expect(screen.queryByTestId('oauth-hosts-differ')).toBeNull()
    expect(
      screen.getByText('oauth.confirm.noRememberUnregistered(appName=Pédalons)')
    ).toBeInTheDocument()
    expect(screen.queryByText(/oauth.confirm.remember\(/)).toBeNull()
  })

  it('warns when the code goes to another host than the one describing the application', () => {
    state.read = { data: { ...CIMD, redirectHost: 'elsewhere.example.net' } }
    renderPage()
    expect(screen.getByTestId('oauth-hosts-differ')).toHaveTextContent(
      'oauth.confirm.hostsDiffer(clientHost=client.example.org,redirectHost=elsewhere.example.net)'
    )
  })

  it('takes a client_id that is a URL of up to 255 characters', () => {
    const clientId = `https://client.example.org/${'a'.repeat(228)}`
    expect(clientId).toHaveLength(255)
    state.read = { data: CIMD }
    renderPage(QUERY.replace('pdl_0123', encodeURIComponent(clientId)))
    expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
  })

  it('shows the metadata cards, from the read and from « Autoriser »', () => {
    state.read = { isError: true, error: apiError(400, ErrorCode.OAUTH_CLIENT_METADATA_INVALID) }
    renderPage()
    expect(screen.getByTestId('oauth-metadata-invalid')).toBeInTheDocument()
    cleanup()
    state.read = {
      isError: true,
      error: apiError(429, ErrorCode.OAUTH_CLIENT_METADATA_RATE_LIMITED),
    }
    renderPage()
    expect(screen.getByTestId('oauth-metadata-rate-limited')).toBeInTheDocument()
    cleanup()
    state.read = { data: CIMD }
    state.authorizeError = apiError(400, ErrorCode.OAUTH_CLIENT_METADATA_INVALID)
    renderPage()
    fireEvent.click(screen.getByText('oauth.confirm.authorize'))
    expect(screen.getByTestId('oauth-metadata-invalid')).toBeInTheDocument()
  })

  // The server refuses an approval without scope, the click as well as the silent one (API-277).
  it.each(['ASK', 'ISSUE'] as const)('sends the scope of the request on %s', (decision) => {
    state.read = { data: { ...DESCRIPTION, decision } }
    renderPage(`${QUERY}&scope=openid%20read`)
    if (decision === 'ASK') fireEvent.click(screen.getByText('oauth.confirm.authorize'))
    expect(state.authorizeCalls).toHaveLength(1)
    expect(state.authorizeCalls[0]).toMatchObject({ data: { scope: 'openid read' } })
  })

  it('sends « Autoriser » without remembered', () => {
    state.read = { data: DESCRIPTION }
    renderPage()
    fireEvent.click(screen.getByText('oauth.confirm.authorize'))
    expect(state.authorizeCalls).toHaveLength(1)
    expect((state.authorizeCalls[0] as { data: Record<string, unknown> }).data).not.toHaveProperty(
      'remembered'
    )
  })

  it('forwards prompt and max_age to the read', () => {
    state.read = { data: DESCRIPTION }
    renderPage(`${QUERY}&prompt=consent&max_age=0`)
    expect(state.readParams).toMatchObject({ prompt: 'consent', max_age: '0' })
  })

  it('ISSUE sends one POST with remembered, without a click', () => {
    state.read = { data: { ...DESCRIPTION, decision: 'ISSUE' } }
    renderPage()
    expect(screen.getByTestId('oauth-transition')).toBeInTheDocument()
    expect(state.authorizeCalls).toHaveLength(1)
    expect(state.authorizeCalls[0]).toMatchObject({ data: { remembered: true, confirmed: true } })
  })

  it('shows the screen again when the server says the consent no longer covers', () => {
    const refetch = vi.fn()
    state.read = { data: { ...DESCRIPTION, decision: 'ISSUE' }, refetch }
    state.authorizeError = apiError(400, ErrorCode.OAUTH_CONSENT_REQUIRED)
    renderPage()
    expect(refetch).toHaveBeenCalled()
    expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
    expect(state.authorizeCalls).toHaveLength(1)
  })

  it('goes to the error address when prompt=none and the consent no longer covers', () => {
    state.read = {
      data: {
        ...DESCRIPTION,
        decision: 'ISSUE',
        errorRedirectUri: 'https://app.example.org/cb?error=consent_required',
      },
      refetch: vi.fn(),
    }
    state.authorizeError = apiError(400, ErrorCode.OAUTH_CONSENT_REQUIRED)
    renderPage(`${QUERY}&prompt=none`)
    expect(assign).toHaveBeenCalledWith('https://app.example.org/cb?error=consent_required')
  })

  it('RETURN_ERROR navigates to the error address, once', () => {
    state.read = {
      data: {
        ...DESCRIPTION,
        decision: 'RETURN_ERROR',
        errorRedirectUri: 'https://app.example.org/cb?error=consent_required',
      },
    }
    renderPage(`${QUERY}&prompt=none`)
    expect(assign).toHaveBeenCalledTimes(1)
    expect(assign).toHaveBeenCalledWith('https://app.example.org/cb?error=consent_required')
  })

  it('OFFER_RETURN does not navigate before the click', () => {
    state.read = {
      data: {
        ...DESCRIPTION,
        decision: 'OFFER_RETURN',
        errorRedirectUri: 'https://app.example.org/cb?error=login_required',
      },
    }
    renderPage(`${QUERY}&prompt=none`)
    expect(screen.getByTestId('oauth-offer-return')).toBeInTheDocument()
    expect(assign).not.toHaveBeenCalled()
    expect(state.authorizeCalls).toHaveLength(0)
    fireEvent.click(screen.getByText('oauth.offerReturn.button(application=Carnet e2e)'))
    expect(assign).toHaveBeenCalledWith('https://app.example.org/cb?error=login_required')
  })

  it('prompt=none waits for the session to be restored, and is not sent to the sign-in', () => {
    state.authLoading = true
    state.read = { data: undefined }
    renderPage(`${QUERY}&prompt=none`)
    expect(screen.getByTestId('loading-page')).toBeInTheDocument()
    expect(screen.queryByTestId('oauth-loading')).toBeNull()
  })

  it.each([
    [ErrorCode.OAUTH_SCOPE_INVALID, 'oauth-scope-invalid'],
    [ErrorCode.OAUTH_REQUEST_UNSUPPORTED, 'oauth-request-unsupported'],
    [ErrorCode.OAUTH_TARGET_INVALID, 'oauth-target-invalid'],
  ])('shows %s in place', (code, testId) => {
    state.read = { isError: true, error: apiError(400, code) }
    renderPage()
    expect(screen.getByTestId(testId)).toBeInTheDocument()
  })
})

import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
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
  authenticated: true,
  logout: vi.fn(),
  readParams: undefined as unknown,
  readEnabled: true,
  // When set, the read answers according to the request it is given.
  readFor: undefined as undefined | ((params: { reauthentication?: string }) => object),
  ticket: vi.fn(),
  loginProps: {} as Record<string, unknown>,
}))

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: state.authenticated ? { displayName: 'Léa' } : null,
    isAuthenticated: state.authenticated,
    isLoading: state.authLoading,
    logout: state.logout,
  }),
}))
vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
// The form has its own tests: here, what it is given, and a sign-in that succeeds.
vi.mock('@/components/auth/LoginForm', () => ({
  LoginForm: (props: Record<string, unknown> & { onSignedIn: () => void }) => {
    state.loginProps = props
    return (
      <button type="button" data-testid="login-form" onClick={props.onSignedIn}>
        {String(props.title)} {String(props.subtitle)}
      </button>
    )
  },
}))
vi.mock('@/hooks/useAppName', () => ({ useAppName: () => 'Pédalons' }))
vi.mock('@/components/common/LoadingSpinner', () => ({
  LoadingPage: () => <div data-testid="loading-page" />,
}))
vi.mock('@/api/endpoints/oauth/oauth', () => ({
  getOauthAuthorizationRequestQueryKey: () => ['/api/oauth/authorize'],
  oauthReauthentication: (body: unknown) => state.ticket(body),
  useOauthAuthorizationRequest: (
    params: { reauthentication?: string },
    options: { query: { enabled: boolean } }
  ) => {
    state.readParams = params
    state.readEnabled = options.query.enabled
    if (!options.query.enabled) return { data: undefined }
    return state.readFor?.(params) ?? state.read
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

let queryClient = new QueryClient()

function page(search: string) {
  return (
    <MantineProvider>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[`/oauth/authorize${search}`]}>
          <OAuthAuthorizePage />
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const renderPage = (search = QUERY) => render(page(search))

const assign = vi.fn()

beforeEach(() => {
  state.read = { data: undefined }
  state.authorizeError = undefined
  state.authorizeCalls = []
  state.authLoading = false
  state.readParams = undefined
  state.readEnabled = true
  state.readFor = undefined
  state.authenticated = true
  state.logout.mockReset()
  state.loginProps = {}
  let tickets = 0
  state.ticket.mockReset().mockImplementation(async () => {
    tickets += 1
    return { ticket: `ticket-${tickets}`, expiresIn: 900 }
  })
  queryClient = new QueryClient()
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

  describe('a new sign-in (docs/LEDGER_*.md API-275)', () => {
    const REQUIRED = {
      isError: true,
      error: apiError(400, ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED),
    }
    /** The server: satisfied only by a request carrying the ticket of the sign-in just made. */
    const requiresTicket =
      (data: OAuthAuthorizationRequestDto = DESCRIPTION) =>
      (params: { reauthentication?: string }) =>
        params.reauthentication ? { data } : REQUIRED
    const signIn = async () => fireEvent.click(await screen.findByTestId('login-form'))
    const sent = () => (state.authorizeCalls.at(-1) as { data: Record<string, unknown> }).data

    it('a session too old for max_age: the form, then the request read with the ticket', async () => {
      state.readFor = requiresTicket()
      const reset = vi.spyOn(queryClient, 'resetQueries')
      renderPage(`${QUERY}&max_age=60&scope=openid&nonce=n1&resource=`)
      // No form before its ticket.
      expect(screen.queryByTestId('login-form')).toBeNull()
      await signIn()
      expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
      expect(state.readParams).toMatchObject({ max_age: '60', reauthentication: 'ticket-1' })
      expect(state.ticket).toHaveBeenCalledTimes(1)
      // The same values as the read; an empty resource is not an absent one.
      expect(state.ticket).toHaveBeenCalledWith({
        clientId: 'pdl_0123',
        redirectUri: 'https://app.example.org/cb',
        codeChallenge: CHALLENGE,
        state: 's1',
        scope: 'openid',
        nonce: 'n1',
        resource: '',
      })
      expect(reset).toHaveBeenCalledTimes(1)

      fireEvent.click(screen.getByText('oauth.confirm.authorize'))
      expect(sent()).toMatchObject({ maxAge: '60', reauthentication: 'ticket-1', resource: '' })
    })

    it('a recent session for max_age sees no extra screen', () => {
      state.read = { data: DESCRIPTION }
      renderPage(`${QUERY}&max_age=86400`)
      expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
      expect(screen.queryByTestId('login-form')).toBeNull()
      expect(state.ticket).not.toHaveBeenCalled()
    })

    it('prompt=login asks a session of a few seconds too, in a form naming no application', async () => {
      state.readFor = requiresTicket()
      renderPage(`${QUERY}&prompt=login`)
      const form = await screen.findByTestId('login-form')
      expect(form).toHaveTextContent(
        'oauth.reauthentication.title oauth.reauthentication.description'
      )
      expect(state.loginProps).toMatchObject({
        afterSignIn: 'stay',
        allowRegister: false,
        // Closed to a signed-in member: hidden.
        forgotPasswordTo: null,
      })
      expect(screen.queryByText(/Carnet e2e/)).toBeNull()
    })

    it('max_age=0 does not loop once signed in again: one POST, with the ticket', async () => {
      state.readFor = requiresTicket({ ...DESCRIPTION, decision: 'ISSUE' })
      renderPage(`${QUERY}&prompt=login&max_age=0`)
      await signIn()
      expect(screen.getByTestId('oauth-transition')).toBeInTheDocument()
      expect(screen.queryByTestId('login-form')).toBeNull()
      expect(state.authorizeCalls).toHaveLength(1)
      expect(sent()).toMatchObject({
        prompt: 'login',
        maxAge: '0',
        reauthentication: 'ticket-1',
        remembered: true,
      })
    })

    it('without a session: one single sign-in, nothing read before it', async () => {
      state.authenticated = false
      state.readFor = requiresTicket()
      const view = renderPage(`${QUERY}&prompt=login`)
      expect(state.readEnabled).toBe(false)
      await screen.findByTestId('login-form')
      expect(state.loginProps.forgotPasswordTo).toBeUndefined()
      // A session appearing by itself is not a sign-in: the form stays.
      state.authenticated = true
      view.rerender(page(`${QUERY}&prompt=login`))
      await signIn()
      expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
      expect(screen.queryByTestId('login-form')).toBeNull()
      expect(state.readParams).toMatchObject({ reauthentication: 'ticket-1' })
    })

    it('waits for the session to be restored before choosing', () => {
      state.authLoading = true
      renderPage(`${QUERY}&max_age=60`)
      expect(screen.getByTestId('loading-page')).toBeInTheDocument()
      expect(state.ticket).not.toHaveBeenCalled()
    })

    it('prompt=none with a session too old goes back to the application, never to a form', () => {
      state.read = {
        data: {
          ...DESCRIPTION,
          decision: 'RETURN_ERROR',
          errorRedirectUri: 'https://app.example.org/cb?error=login_required',
        },
      }
      renderPage(`${QUERY}&prompt=none&max_age=0`)
      expect(assign).toHaveBeenCalledWith('https://app.example.org/cb?error=login_required')
      expect(screen.queryByTestId('login-form')).toBeNull()
      expect(state.ticket).not.toHaveBeenCalled()
    })

    it('prompt=none whose POST is refused for age reads again, without a form', async () => {
      const refetch = vi.fn(async () => ({ data: { decision: 'RETURN_ERROR' } }))
      state.read = { data: { ...DESCRIPTION, decision: 'ISSUE' }, refetch }
      state.authorizeError = apiError(400, ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED)
      renderPage(`${QUERY}&prompt=none&max_age=1`)
      await waitFor(() => expect(refetch).toHaveBeenCalledTimes(1))
      expect(screen.queryByTestId('login-form')).toBeNull()
      expect(state.ticket).not.toHaveBeenCalled()
      expect(state.authorizeCalls).toHaveLength(1)
    })

    it('max_age gone by when « Autoriser » is pressed: the form again, with a new ticket', async () => {
      state.read = { data: DESCRIPTION }
      state.authorizeError = apiError(400, ErrorCode.OAUTH_REAUTHENTICATION_REQUIRED)
      renderPage(`${QUERY}&max_age=60`)
      fireEvent.click(screen.getByText('oauth.confirm.authorize'))
      await signIn()
      expect(screen.getByTestId('oauth-consent')).toBeInTheDocument()
      state.authorizeError = undefined
      fireEvent.click(screen.getByText('oauth.confirm.authorize'))
      expect(sent()).toMatchObject({ reauthentication: 'ticket-1' })
    })

    it('still refused after a sign-in: the form again, with a fresh ticket', async () => {
      state.readFor = () => REQUIRED
      renderPage(`${QUERY}&prompt=login`)
      await signIn()
      await screen.findByTestId('login-form')
      expect(state.ticket).toHaveBeenCalledTimes(2)
    })

    it('shows a failed ticket, and takes another on retry', async () => {
      state.readFor = requiresTicket()
      state.ticket.mockRejectedValueOnce(apiError(500, ErrorCode.INTERNAL_ERROR))
      renderPage(`${QUERY}&prompt=login`)
      await screen.findByTestId('oauth-ticket-failed')
      expect(screen.queryByTestId('login-form')).toBeNull()
      fireEvent.click(screen.getByText('oauth.errors.retry'))
      expect(await screen.findByTestId('login-form')).toBeInTheDocument()
    })

    it('withdraws the form when its ticket expires, until a click asks for another', async () => {
      state.readFor = requiresTicket()
      state.ticket.mockResolvedValueOnce({ ticket: 'short', expiresIn: 0 })
      renderPage(`${QUERY}&prompt=login`)
      await screen.findByTestId('oauth-reauthentication-expired')
      expect(state.ticket).toHaveBeenCalledTimes(1)
      fireEvent.click(screen.getByText('oauth.errors.retry'))
      await signIn()
      expect(state.readParams).toMatchObject({ reauthentication: 'ticket-1' })
      expect(state.ticket).toHaveBeenCalledTimes(2)
    })

    it('giving up goes to the home, the session left open', async () => {
      state.readFor = requiresTicket()
      renderPage(`${QUERY}&prompt=login`)
      await screen.findByTestId('login-form')
      expect(screen.getByRole('link', { name: 'oauth.reauthentication.giveUp' })).toHaveAttribute(
        'href',
        '/'
      )
      fireEvent.click(screen.getByRole('link', { name: 'oauth.reauthentication.giveUp' }))
      expect(state.logout).not.toHaveBeenCalled()
      expect(assign).not.toHaveBeenCalled()
    })
  })
})

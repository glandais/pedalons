import { createHash, randomUUID } from 'node:crypto'

/** A fake Pedalons: the OAuth endpoints of the backend and a few API routes, as a web fetch function. */
export class FakePedalons {
  readonly calls: Array<{ method: string; path: string; search: string; auth: string | null }> = []
  readonly issuer: string
  private codes = new Map<string, { challenge: string; redirectUri: string; scope: string }>()
  private refreshTokens = new Map<string, string>() // refresh -> scope
  private accessTokens = new Set<string>()
  revoked: string[] = []
  /** The next renewal answers as within the grace of another one: no refresh_token. */
  graceNextRefresh = false
  /** Seconds of access-token life handed out. */
  expiresIn = 900
  /** When set, the next API call answers it once. */
  nextApi: Response | null = null
  issuerOverride: string | null = null
  extraRoutes = new Map<string, (url: URL, req: Request) => Response | Promise<Response>>()

  constructor(issuer = 'http://pedalons.test') {
    this.issuer = issuer
  }

  readonly fetch: typeof fetch = async (input, init) => {
    const request = new Request(input as string, init)
    const url = new URL(request.url)
    this.calls.push({
      method: request.method,
      path: url.pathname,
      search: url.search,
      auth: request.headers.get('authorization'),
    })
    const path = url.pathname
    if (path === '/.well-known/oauth-authorization-server') return this.metadata()
    if (path === '/oauth/authorize') return this.authorize(url)
    if (path === '/api/oauth/token') return this.token(request)
    if (path === '/api/oauth/revoke') {
      const form = new URLSearchParams(await request.text())
      this.revoked.push(form.get('token') ?? '')
      this.refreshTokens.delete(form.get('token') ?? '')
      return new Response(null, { status: 200 })
    }
    if (path === '/api/oauth/userinfo') return Response.json({ sub: 'u1', name: 'Léa Test' })
    const extra = this.extraRoutes.get(`${request.method} ${path}`)
    if (extra) return extra(url, request)
    return this.api(url, request)
  }

  private metadata(): Response {
    const i = this.issuer
    return Response.json({
      issuer: this.issuerOverride ?? i,
      authorization_endpoint: `${i}/oauth/authorize`,
      token_endpoint: `${i}/api/oauth/token`,
      jwks_uri: `${i}/api/oauth/jwks`,
      revocation_endpoint: `${i}/api/oauth/revoke`,
      userinfo_endpoint: `${i}/api/oauth/userinfo`,
      code_challenge_methods_supported: ['S256'],
      authorization_response_iss_parameter_supported: true,
    })
  }

  private authorize(url: URL): Response {
    const q = url.searchParams
    if (q.get('client_id') !== 'pedalons:mcp') return new Response('bad client', { status: 400 })
    const redirect = q.get('redirect_uri') ?? ''
    if (!/^http:\/\/(127\.0\.0\.1|\[::1\]):\d+\/callback$/.test(redirect))
      return new Response('bad redirect', { status: 400 })
    if (q.get('code_challenge_method') !== 'S256' || !q.get('code_challenge'))
      return new Response('bad pkce', { status: 400 })
    if (q.has('resource')) return new Response('stdio asks no resource', { status: 400 })
    const code = randomUUID()
    const scope = ['read', 'participate', 'content'].filter((s) =>
      (q.get('scope') ?? '').split(' ').includes(s)
    )
    // The server closes the ladder upwards.
    const top = Math.max(...scope.map((s) => ['read', 'participate', 'content'].indexOf(s)))
    const granted = `openid profile ${['read', 'participate', 'content'].slice(0, top + 1).join(' ')}`
    this.codes.set(code, {
      challenge: q.get('code_challenge')!,
      redirectUri: redirect,
      scope: granted,
    })
    const back = new URL(redirect)
    back.searchParams.set('code', code)
    back.searchParams.set('state', q.get('state') ?? '')
    back.searchParams.set('iss', this.issuer)
    return new Response(null, { status: 302, headers: { Location: back.toString() } })
  }

  private async token(request: Request): Promise<Response> {
    const form = new URLSearchParams(await request.text())
    const error = (code: string) =>
      Response.json({ error: code, error_description: 'x' }, { status: 400 })
    if (form.get('grant_type') === 'authorization_code') {
      const entry = this.codes.get(form.get('code') ?? '')
      this.codes.delete(form.get('code') ?? '')
      if (!entry || entry.redirectUri !== form.get('redirect_uri')) return error('invalid_grant')
      const challenge = createHash('sha256')
        .update(form.get('code_verifier') ?? '')
        .digest('base64url')
      if (challenge !== entry.challenge) return error('invalid_grant')
      return this.issue(entry.scope)
    }
    if (form.get('grant_type') === 'refresh_token') {
      const scope = this.refreshTokens.get(form.get('refresh_token') ?? '')
      if (!scope) return error('invalid_grant')
      if (this.graceNextRefresh) {
        this.graceNextRefresh = false
        return this.issue(scope, false)
      }
      this.refreshTokens.delete(form.get('refresh_token')!)
      return this.issue(scope)
    }
    return error('unsupported_grant_type')
  }

  private issue(scope: string, rotate = true): Response {
    const access = `at-${randomUUID()}`
    const refresh = `rt-${randomUUID()}`
    this.accessTokens.add(access)
    if (rotate) this.refreshTokens.set(refresh, scope)
    return Response.json({
      access_token: access,
      token_type: 'Bearer',
      expires_in: this.expiresIn,
      ...(rotate && { refresh_token: refresh }),
      scope,
    })
  }

  /** Lets the API accept a token that was not issued by the token endpoint (a minted JWT). */
  trust(token: string): void {
    this.accessTokens.add(token)
  }

  /** Makes every access token handed out so far fail with 401. */
  expireAccessTokens(): void {
    this.accessTokens.clear()
  }

  private api(url: URL, request: Request): Response {
    const auth = request.headers.get('authorization')
    if (!auth?.startsWith('Bearer ') || !this.accessTokens.has(auth.slice(7))) {
      return Response.json({ code: 'UNAUTHORIZED' }, { status: 401 })
    }
    if (this.nextApi) {
      const response = this.nextApi
      this.nextApi = null
      return response
    }
    const ride = /^\/api\/teams\/([^/]+)\/rides\/([^/]+)$/.exec(url.pathname)
    if (ride) {
      if (decodeURIComponent(ride[2]!) === 'missing')
        return Response.json({ code: 'NOT_FOUND' }, { status: 404 })
      return Response.json({
        id: 'r1',
        slug: decodeURIComponent(ride[2]!),
        name: 'Sortie du dimanche',
        version: 3,
        thumbnailUrl: 'https://x/t.png',
        groupSummaries: [{ id: 'g' }],
        groups: [{ id: 'g1', leader: null, thumbnailLightUrl: 'x', routeSlug: 'boucle' }],
      })
    }
    if (url.pathname === '/api/publications') {
      return Response.json({
        publications: [{ id: 'p1', name: 'A', topParticipants: [{ id: 'u' }] }],
        total: 1,
        page: 0,
        size: 10,
        upcomingTotal: 1,
      })
    }
    if (url.pathname === '/api/big') return Response.json({ text: 'x'.repeat(200_000) })
    return Response.json({ code: 'NOT_FOUND' }, { status: 404 })
  }
}

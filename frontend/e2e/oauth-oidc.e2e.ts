import { createHash, createPublicKey, createVerify, randomBytes } from 'node:crypto'
import { apiContext, apiPost } from './support/api'
import { newTeam, newUser, signIn } from './support/data'
import { callAs, declareClient, jwtPayload, tokensFor } from './support/oauth'
import { expect, test } from './support/fixtures'
import { stack } from './support/stack'
import { hydrated } from './support/ui'

/**
 * The OpenID Connect layer on the OAuth authorization-code flow (docs/LEDGER_*.md API-268, lot 1):
 * the discovery documents, the key set, the `id_token` of an application that asked for `openid`,
 * `userinfo`, the revocation (RFC 7009) and a sign-out that takes effect at once.
 *
 * Access tokens have a single form since API-273. The application is played
 * from Node: its `redirect_uri` is an address the browser never reaches, intercepted by the test.
 */

const REDIRECT_URI = 'https://app.example.org/callback'
const ORIGIN = stack.baseURL.replace(/\/+$/, '')

interface Discovery {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  userinfo_endpoint: string
  jwks_uri: string
  revocation_endpoint: string
  code_challenge_methods_supported: string[]
  authorization_response_iss_parameter_supported: boolean
}

interface Jwk {
  kty: string
  kid: string
  n: string
  e: string
}

interface TokenResponse {
  access_token: string
  id_token?: string
  scope?: string
  refresh_token?: string
}

const base64url = (buffer: Buffer) => buffer.toString('base64url')

/** What the base URL of the stack is, once the trailing slash of the backend's `issuer` is ignored. */
const normalised = (url: string) => url.replace(/\/+$/, '')

/** The path and query of a URL the backend published, whichever origin it names. */
function pathOf(url: string) {
  const parsed = new URL(url)
  return `${parsed.pathname}${parsed.search}`
}

async function getJson<T>(
  path: string
): Promise<{ status: number; body: T; headers: Record<string, string> }> {
  const api = await apiContext()
  try {
    const response = await api.get(path)
    return {
      status: response.status(),
      body: (await response.json()) as T,
      headers: response.headers(),
    }
  } finally {
    await api.dispose()
  }
}

async function postForm(path: string, form: Record<string, string>, accessToken?: string) {
  const api = await apiContext(accessToken)
  try {
    const response = await api.post(path, { form })
    const text = await response.text()
    return { status: response.status(), json: text ? JSON.parse(text) : undefined }
  } finally {
    await api.dispose()
  }
}

async function userinfoStatus(accessToken: string) {
  const api = await apiContext(accessToken)
  try {
    return (await api.get('/api/oauth/userinfo')).status()
  } finally {
    await api.dispose()
  }
}

function decode(jwt: string) {
  const [header, payload, signature] = jwt.split('.')
  return {
    header: JSON.parse(Buffer.from(header, 'base64url').toString()) as Record<string, unknown>,
    payload: JSON.parse(Buffer.from(payload, 'base64url').toString()) as Record<string, unknown>,
    signedPart: `${header}.${payload}`,
    signature: Buffer.from(signature, 'base64url'),
  }
}

test.describe('discovery and keys', () => {
  for (const path of [
    '/.well-known/openid-configuration',
    '/.well-known/oauth-authorization-server',
  ]) {
    test(`${path} is the backend's document for this host`, async () => {
      const { status, body, headers } = await getJson<Discovery>(path)
      expect(status).toBe(200)
      expect(headers['content-type']).toContain('application/json')
      expect(normalised(body.issuer)).toBe(ORIGIN)
      expect(body.code_challenge_methods_supported).toEqual(['S256'])
      // The refusal carries `iss` too (RFC 9207), API-201.
      expect(body.authorization_response_iss_parameter_supported).toBe(true)
      expect(pathOf(body.jwks_uri)).toBe('/api/oauth/jwks')
      expect(pathOf(body.token_endpoint)).toBe('/api/oauth/token')
    })
  }

  test('the jwks_uri lists the signing key', async () => {
    const { body: discovery } = await getJson<Discovery>('/.well-known/openid-configuration')
    const { status, body } = await getJson<{ keys: Jwk[] }>(pathOf(discovery.jwks_uri))
    expect(status).toBe(200)
    expect(body.keys.length).toBeGreaterThan(0)
    expect(body.keys[0]).toMatchObject({ kty: 'RSA', use: 'sig', alg: 'RS256' })
    expect(body.keys[0].kid).toBeTruthy()
  })
})

test('an application asking for openid gets an id_token it can verify, then userinfo, then revokes', async ({
  page,
  context,
}) => {
  const rider = await newUser('oidc rider')
  await signIn(context, rider)

  const verifier = base64url(randomBytes(32))
  const challenge = base64url(createHash('sha256').update(verifier).digest())
  // Applications are declared by a member (docs/LEDGER_*.md API-201): a free client_id is refused.
  const clientId = (await declareClient(rider, 'OIDC e2e', [REDIRECT_URI])).clientId
  const nonce = 'n1'

  // The application's address is not served by anyone: take the redirect before it leaves.
  let redirected: string | undefined
  await page.route('https://app.example.org/**', (route) => {
    redirected = route.request().url()
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<p>app</p>' })
  })

  const query = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    scope: 'openid profile email read',
    nonce,
    state: 's',
  })
  await page.goto(`/oauth/authorize?${query.toString()}`)
  const authorize = page.getByRole('main').getByRole('button', { name: 'Autoriser', exact: true })
  await hydrated(authorize)
  // The screen lists what is asked: four lines, « read » being the only one of the ladder asked.
  await expect(page.getByTestId('oauth-scope-list').locator('[data-scope]')).toHaveCount(4)
  await authorize.click()
  await expect.poll(() => redirected).toBeTruthy()

  const callback = new URL(redirected!)
  const code = callback.searchParams.get('code')!
  expect(callback.searchParams.get('state')).toBe('s')
  expect(normalised(callback.searchParams.get('iss')!)).toBe(ORIGIN)
  expect(code).toBeTruthy()

  const token = await postForm('/api/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  })
  expect(token.status).toBe(200)
  const tokens = token.json as TokenResponse
  expect(tokens.scope).toBe('openid profile email read')
  expect(tokens.id_token).toBeTruthy()

  // The id_token's signature, checked against the published key set.
  const id = decode(tokens.id_token!)
  const { body: keys } = await getJson<{ keys: Jwk[] }>('/api/oauth/jwks')
  const jwk = keys.keys.find((key) => key.kid === id.header.kid)
  expect(jwk).toBeDefined()
  const verify = createVerify('RSA-SHA256')
  verify.update(id.signedPart)
  expect(verify.verify(createPublicKey({ key: jwk as never, format: 'jwk' }), id.signature)).toBe(
    true
  )

  // The access token says what it may do, and carries no address or name (docs/LEDGER_*.md API-270).
  const access = jwtPayload(tokens.access_token)
  expect(access.scope).toBe('openid profile email read')
  expect(access).not.toHaveProperty('email')
  expect(access).not.toHaveProperty('displayName')

  expect(id.payload.aud).toBe(clientId)
  expect(id.payload.nonce).toBe(nonce)
  expect(normalised(id.payload.iss as string)).toBe(ORIGIN)
  expect(id.payload.at_hash).toBe(
    base64url(createHash('sha256').update(tokens.access_token).digest().subarray(0, 16))
  )

  // userinfo also answers a POST (OIDC Core §5.3.1), with the same claims.
  const post = await apiContext(tokens.access_token)
  const postInfo = await post.post('/api/oauth/userinfo')
  expect(postInfo.status()).toBe(200)
  expect(((await postInfo.json()) as { sub: string }).sub).toBe(id.payload.sub)
  await post.dispose()

  // An id_token opens nothing.
  expect(await userinfoStatus(tokens.id_token!)).toBe(401)

  // userinfo answers for the same person.
  const api = await apiContext(tokens.access_token)
  const info = await api.get('/api/oauth/userinfo')
  expect(info.status()).toBe(200)
  const claims = (await info.json()) as { sub: string; email: string }
  await api.dispose()
  expect(claims.sub).toBe(id.payload.sub)
  expect(claims.email).toBe(rider.user.email)

  // Revoking the access token closes the session at once.
  const revoked = await postForm('/api/oauth/revoke', {
    token: tokens.access_token,
    client_id: clientId,
  })
  expect(revoked.status).toBe(200)
  expect(await userinfoStatus(tokens.access_token)).toBe(401)
})

test('userinfo gives the claims of the scopes held, and a token without `participate` is refused an action', async () => {
  const rider = await newUser('oidc scopes')
  const owner = await newUser('oidc scopes owner')
  const team = await newTeam(owner, 'Équipe scopes', { visibility: 'PUBLIC' })
  const clientId = (await declareClient(rider, 'Scopes e2e', [REDIRECT_URI])).clientId

  // openid alone: the identifier, no name, no address.
  const identity = await tokensFor(rider, clientId, 'openid')
  expect(identity.scope).toBe('openid')
  const sub = await callAs(identity.access_token, 'get', '/api/oauth/userinfo')
  expect(sub.status).toBe(200)
  expect(sub.json).toHaveProperty('sub')
  expect(sub.json).not.toHaveProperty('email')
  expect(sub.json).not.toHaveProperty('name')

  const full = await tokensFor(rider, clientId, 'openid profile email')
  const claims = await callAs(full.access_token, 'get', '/api/oauth/userinfo')
  expect(claims.json).toMatchObject({ email: rider.user.email })
  expect(claims.json).toHaveProperty('name')

  // Without openid, userinfo is out of reach, and the 403 says which scope would do (RFC 6750).
  const noOpenid = await tokensFor(rider, clientId, 'read')
  const refused = await callAs(noOpenid.access_token, 'get', '/api/oauth/userinfo')
  expect(refused.status).toBe(403)
  expect(refused.headers['www-authenticate']).toContain('insufficient_scope')

  // A read token reads, and does not act as a member; the ladder gives read with participate.
  expect((await callAs(noOpenid.access_token, 'get', `/api/teams/${team.slug}`)).status).toBe(200)
  const join = await callAs(noOpenid.access_token, 'post', `/api/teams/${team.slug}/members/join`)
  expect(join.status).toBe(403)
  expect(join.headers['www-authenticate']).toContain('insufficient_scope')
  expect(join.json).toMatchObject({ code: 'INSUFFICIENT_SCOPE' })

  const participant = await tokensFor(rider, clientId, 'participate')
  expect(participant.scope).toBe('read participate')
  const joined = await callAs(
    participant.access_token,
    'post',
    `/api/teams/${team.slug}/members/join`
  )
  expect(joined.status).toBe(201)
})

test('signing out everywhere sends the open page back to the sign-in at once', async ({
  page,
  context,
}) => {
  const rider = await newUser('oidc signout')
  await signIn(context, rider)
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()

  await apiPost(rider, '/api/auth/logout-all')

  // Without a reload, the page still holds the access token it had in memory: a client-side
  // navigation sends it, the API refuses it at once (401), the refresh is refused too, and the
  // page lands on the sign-in. A page.goto would go through the revoked cookie instead.
  const refusedToken = page.waitForResponse(
    (r) =>
      r.url().includes('/api/') &&
      r.status() === 401 &&
      !!r.request().headers()['authorization']?.startsWith('Bearer ')
  )
  await page.evaluate(() => {
    window.history.pushState({}, '', '/profil')
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  await refusedToken
  await expect(page).toHaveURL(/\/(connexion|login)/)
})

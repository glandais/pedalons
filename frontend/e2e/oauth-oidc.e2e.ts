import { createHash, createPublicKey, createVerify, randomBytes } from 'node:crypto'
import { apiContext, apiPost } from './support/api'
import { newUser, signIn } from './support/data'
import { declareClient } from './support/oauth'
import { expect, test } from './support/fixtures'
import { stack } from './support/stack'
import { hydrated } from './support/ui'

/**
 * The OpenID Connect layer on the OAuth authorization-code flow (docs/LEDGER_*.md API-268, lot 1):
 * the discovery documents, the key set, the `id_token` of an application that asked for `openid`,
 * `userinfo`, the revocation (RFC 7009) and a sign-out that takes effect at once.
 *
 * The e2e stack runs with `PEDALONS_AUTH_JWT_OIDC_FORM=true` (.env.e2e). The application is played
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
    scope: 'openid profile email',
    nonce,
    state: 's',
  })
  await page.goto(`/oauth/authorize?${query.toString()}`)
  const authorize = page.getByRole('main').getByRole('button', { name: 'Autoriser', exact: true })
  await hydrated(authorize)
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
  expect(tokens.scope).toBe('openid profile email')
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

test('signing out everywhere sends the open page back to the sign-in at once', async ({
  page,
  context,
}) => {
  const rider = await newUser('oidc signout')
  await signIn(context, rider)
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible()

  await apiPost(rider, '/api/auth/logout-all')

  // The page's next request is refused, its refresh too: it lands on the sign-in.
  await page.goto('/profil')
  await expect(page).toHaveURL(/\/(connexion|login)/)
})

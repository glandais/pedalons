import { createHash, randomBytes } from 'node:crypto'
import type { OAuthClientDto, OAuthClientRequest } from '../../src/api/dto'
import { apiContext, apiPost, type Caller } from './api'

/**
 * What the OAuth specs share (docs/LEDGER_*.md API-201, API-268): declaring an application, PKCE,
 * the authorization given by the API instead of the consent screen, and the token endpoint. The
 * applications are played from Node; their `redirect_uri` is an address the browser never reaches.
 */

export const REDIRECT_URI = 'https://app.example.org/callback'

/** What the specs ask for unless they say otherwise (docs/LEDGER_*.md API-270: `scope` is required). */
export const DEFAULT_SCOPE = 'openid read'

export interface TokenResponse {
  access_token: string
  id_token?: string
  scope?: string
  refresh_token?: string
}

const base64url = (buffer: Buffer) => buffer.toString('base64url')

/** A PKCE pair. */
export function pkce() {
  const verifier = base64url(randomBytes(32))
  return { verifier, challenge: base64url(createHash('sha256').update(verifier).digest()) }
}

/** Declares an application as `owner`, through the API the « Mes applications » page uses. */
export const declareClient = (
  owner: Caller,
  name: string,
  redirectUris: string[] = [REDIRECT_URI]
) =>
  apiPost<OAuthClientDto>(owner, '/api/users/me/oauth-clients', {
    name,
    redirectUris,
  } satisfies OAuthClientRequest)

/** The query an application puts on `/oauth/authorize`. */
export function authorizeQuery(
  clientId: string,
  challenge: string,
  overrides: Record<string, string> = {}
) {
  return new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state: 's',
    scope: DEFAULT_SCOPE,
    ...overrides,
  })
}

/**
 * The code the member gives an application without opening the consent screen. Like a press on
 * « Autoriser », it remembers the consent (docs/LEDGER_*.md API-270).
 */
export async function authorizeAs(
  member: Caller,
  clientId: string,
  challenge: string,
  redirectUri = REDIRECT_URI,
  scope = DEFAULT_SCOPE
): Promise<string> {
  const { redirectUri: back } = await apiPost<{ redirectUri: string }>(
    member,
    '/api/oauth/authorize',
    {
      clientId,
      redirectUri,
      codeChallenge: challenge,
      codeChallengeMethod: 'S256',
      state: 's',
      scope,
      confirmed: true,
    }
  )
  return new URL(back).searchParams.get('code')!
}

/** A form POST (the token and revocation endpoints). */
export async function postForm(path: string, form: Record<string, string>, accessToken?: string) {
  const api = await apiContext(accessToken)
  try {
    const response = await api.post(path, { form })
    const text = await response.text()
    return { status: response.status(), json: text ? JSON.parse(text) : undefined }
  } finally {
    await api.dispose()
  }
}

/** What an application holds after the whole flow: the tokens of a session opened with `scope`. */
export async function tokensFor(
  member: Caller,
  clientId: string,
  scope = DEFAULT_SCOPE
): Promise<TokenResponse> {
  const { verifier, challenge } = pkce()
  const code = await authorizeAs(member, clientId, challenge, REDIRECT_URI, scope)
  const { status, tokens } = await exchange(clientId, code, verifier)
  if (status !== 200) throw new Error(`token endpoint answered ${status}`)
  return tokens
}

/** A call made with an application's access token, whatever the answer. */
export async function callAs(
  accessToken: string,
  method: 'get' | 'post',
  path: string,
  data?: unknown
) {
  const api = await apiContext(accessToken)
  try {
    const response = await api[method](path, data === undefined ? {} : { data })
    const text = await response.text()
    return {
      status: response.status(),
      headers: response.headers(),
      json: text ? (JSON.parse(text) as Record<string, unknown>) : undefined,
    }
  } finally {
    await api.dispose()
  }
}

/** The payload of a JWT, unverified. */
export const jwtPayload = (jwt: string) =>
  JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString()) as Record<string, unknown>

/** The code exchanged for tokens, as the application would. */
export async function exchange(clientId: string, code: string, verifier: string) {
  const response = await postForm('/api/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: REDIRECT_URI,
    code_verifier: verifier,
  })
  return { ...response, tokens: response.json as TokenResponse }
}

/** The status `GET /api/oauth/userinfo` gives to a bearer token. */
export async function userinfoStatus(accessToken: string) {
  const api = await apiContext(accessToken)
  try {
    return (await api.get('/api/oauth/userinfo')).status()
  } finally {
    await api.dispose()
  }
}

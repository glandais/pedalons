import { createHash, randomBytes } from 'node:crypto'
import type { OAuthClientDto, OAuthClientRequest } from '../../src/api/dto'
import { apiContext, apiPost, type Caller } from './api'

/**
 * What the OAuth specs share (docs/LEDGER_*.md API-201, API-268): declaring an application, PKCE,
 * the authorization given by the API instead of the consent screen, and the token endpoint. The
 * applications are played from Node; their `redirect_uri` is an address the browser never reaches.
 */

export const REDIRECT_URI = 'https://app.example.org/callback'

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
    ...overrides,
  })
}

/** The code the member gives an application without opening the consent screen. */
export async function authorizeAs(
  member: Caller,
  clientId: string,
  challenge: string,
  redirectUri = REDIRECT_URI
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

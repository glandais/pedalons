import type { AuthServerMetadata } from './discovery.js'

export interface TokenSet {
  accessToken: string
  /** Seconds. */
  expiresIn: number
  refreshToken: string
  scope: string
}

/** A renewal within the grace of another one's rotation has no refresh token: keep the one held. */
export type RefreshedTokens = Omit<TokenSet, 'refreshToken'> & { refreshToken?: string }

export class OAuthError extends Error {
  constructor(
    readonly code: string,
    readonly status: number
  ) {
    super(`OAuth error: ${code}`)
  }
}

/** POST to the token endpoint, form-encoded; the error description is never kept (it may echo input). */
export function postToken(
  metadata: AuthServerMetadata,
  form: Record<string, string> & { grant_type: 'refresh_token' },
  fetchImpl: typeof fetch
): Promise<RefreshedTokens>
export function postToken(
  metadata: AuthServerMetadata,
  form: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<TokenSet>
export async function postToken(
  metadata: AuthServerMetadata,
  form: Record<string, string>,
  fetchImpl: typeof fetch
): Promise<RefreshedTokens> {
  const response = await fetchImpl(metadata.token_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams(form),
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  })
  const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
  if (!response.ok) {
    throw new OAuthError(
      typeof body?.error === 'string' ? body.error : 'server_error',
      response.status
    )
  }
  const mayOmitRefresh = form.grant_type === 'refresh_token' && body?.refresh_token == null
  if (
    !body ||
    typeof body.access_token !== 'string' ||
    (!mayOmitRefresh && typeof body.refresh_token !== 'string') ||
    typeof body.expires_in !== 'number'
  ) {
    throw new OAuthError('invalid_response', response.status)
  }
  return {
    accessToken: body.access_token,
    refreshToken: typeof body.refresh_token === 'string' ? body.refresh_token : undefined,
    expiresIn: body.expires_in,
    scope: typeof body.scope === 'string' ? body.scope : '',
  }
}

export async function revoke(
  metadata: AuthServerMetadata,
  refreshToken: string,
  clientId: string,
  fetchImpl: typeof fetch
): Promise<void> {
  if (!metadata.revocation_endpoint) return
  await fetchImpl(metadata.revocation_endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token: refreshToken, client_id: clientId }),
    redirect: 'error',
    signal: AbortSignal.timeout(15_000),
  }).catch(() => {})
}

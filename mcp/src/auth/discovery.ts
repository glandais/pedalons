export interface AuthServerMetadata {
  issuer: string
  authorization_endpoint: string
  token_endpoint: string
  jwks_uri?: string
  revocation_endpoint?: string
  userinfo_endpoint?: string
  code_challenge_methods_supported?: string[]
  authorization_response_iss_parameter_supported?: boolean
}

export class DiscoveryError extends Error {}

/**
 * Reads /.well-known/oauth-authorization-server of the instance. The issuer must be the URL we
 * were given, to the byte (RFC 8414 §3.3), and every endpoint must live on its origin: the
 * authorization code and the refresh token are only ever sent there.
 */
export async function discover(
  baseUrl: string,
  fetchImpl: typeof fetch
): Promise<AuthServerMetadata> {
  let response: Response
  try {
    response = await fetchImpl(`${baseUrl}/.well-known/oauth-authorization-server`, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    })
  } catch {
    throw new DiscoveryError(`Cannot reach ${baseUrl}`)
  }
  if (!response.ok)
    throw new DiscoveryError(
      `${baseUrl} did not publish its OAuth metadata (HTTP ${response.status})`
    )
  const metadata = (await response.json().catch(() => null)) as AuthServerMetadata | null
  if (!metadata || typeof metadata !== 'object') throw new DiscoveryError('Invalid OAuth metadata')
  if (metadata.issuer !== baseUrl) {
    throw new DiscoveryError(
      'The issuer announced by the server is not the one asked for: refusing it'
    )
  }
  if (!metadata.code_challenge_methods_supported?.includes('S256')) {
    throw new DiscoveryError('The server does not support PKCE S256')
  }
  for (const key of [
    'authorization_endpoint',
    'token_endpoint',
    'revocation_endpoint',
    'userinfo_endpoint',
  ] as const) {
    const value = metadata[key]
    if (value === undefined) continue
    if (typeof value !== 'string' || new URL(value).origin !== new URL(baseUrl).origin) {
      throw new DiscoveryError(`${key} is not on the origin of ${baseUrl}`)
    }
  }
  if (!metadata.authorization_endpoint || !metadata.token_endpoint) {
    throw new DiscoveryError('Incomplete OAuth metadata')
  }
  return metadata
}

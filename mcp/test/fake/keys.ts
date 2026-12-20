import { SignJWT, exportJWK, generateKeyPair, type JWK } from 'jose'

export interface TestKey {
  kid: string
  privateKey: CryptoKey
  jwk: JWK
}

export async function makeKey(kid: string): Promise<TestKey> {
  const { publicKey, privateKey } = await generateKeyPair('RS256', { extractable: true })
  return {
    kid,
    privateKey,
    jwk: { ...(await exportJWK(publicKey)), kid, alg: 'RS256', use: 'sig' },
  }
}

export const RESOURCE = 'https://mcp.test.example/mcp'

export interface MintOptions {
  key: TestKey
  issuer: string
  aud?: string | string[]
  typ?: string
  scope?: string
  expiresIn?: string | number
  claims?: Record<string, unknown>
  omit?: string[]
}

/** An access token shaped like the backend's: at+jwt, RS256, aud = [API, resource]. */
export async function mint(options: MintOptions): Promise<string> {
  const claims: Record<string, unknown> = {
    client_id: 'pedalons:mcp',
    sid: 's1',
    scope: options.scope ?? 'openid profile read',
    ...options.claims,
  }
  for (const name of options.omit ?? []) delete claims[name]
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: options.key.kid, typ: options.typ ?? 'at+jwt' })
    .setIssuer(options.issuer)
    .setSubject('user-secret-id')
    .setAudience(options.aud ?? [`${options.issuer}/api`, RESOURCE])
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? '15m')
    .sign(options.key.privateKey)
}

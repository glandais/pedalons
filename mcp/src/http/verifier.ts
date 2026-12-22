import { createRemoteJWKSet, customFetch, errors, jwtVerify, type JWTVerifyGetKey } from 'jose'
import type { AuthInfo } from '@modelcontextprotocol/server'
import { discover } from '../auth/discovery.js'
import { resourceMetadataUrl } from './challenge.js'

/** The token is not acceptable: the reason is short and generic, safe to send back. */
export class TokenRefused extends Error {}
/** The authorization server could not be asked: the token is not judged, the answer is 503. */
export class VerifierUnavailable extends Error {}

/** The jose errors that judge the token itself: only these answer 401. */
const TOKEN_ERRORS = [
  errors.JWTInvalid,
  errors.JWTClaimValidationFailed,
  errors.JWSInvalid,
  errors.JWSSignatureVerificationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JOSENotSupported,
  errors.JWKSNoMatchingKey,
  // No kid while the set holds several keys.
  errors.JWKSMultipleMatchingKeys,
]

export interface VerifierOptions {
  issuer: string
  resource: string
  fetch: typeof fetch
}

/**
 * Verifies the access tokens of Pedalons: RS256, `typ` at+jwt, the issuer, and a `resource` in
 * `aud` (exact string). A token minted for the site, the app or the stdio client carries the API
 * audience only and is refused here (RFC 8707, MCP authorization §"token audience binding").
 */
export class TokenVerifier {
  private jwks: JWTVerifyGetKey | null = null
  private starting: Promise<JWTVerifyGetKey> | null = null
  readonly metadataUrl: string

  constructor(private readonly options: VerifierOptions) {
    this.metadataUrl = resourceMetadataUrl(options.resource)
  }

  /** Reads the metadata of the authorization server; retried at the next call when it failed. */
  async init(): Promise<void> {
    await this.keys()
  }

  private keys(): Promise<JWTVerifyGetKey> {
    if (this.jwks) return Promise.resolve(this.jwks)
    this.starting ??= (async () => {
      try {
        const metadata = await discover(this.options.issuer, this.options.fetch)
        if (
          !metadata.jwks_uri ||
          new URL(metadata.jwks_uri).origin !== new URL(this.options.issuer).origin
        )
          throw new Error('jwks_uri is missing or not on the issuer origin')
        const set = createRemoteJWKSet(new URL(metadata.jwks_uri), {
          cooldownDuration: 30_000,
          cacheMaxAge: 10 * 60_000,
          timeoutDuration: 5_000,
          [customFetch]: (url: string, init: RequestInit) => this.options.fetch(url, init),
        })
        this.jwks = set
        return set
      } finally {
        this.starting = null
      }
    })().catch(() => {
      throw new VerifierUnavailable('Cannot read the authorization server metadata')
    })
    return this.starting
  }

  async verify(token: string): Promise<AuthInfo> {
    const keys = await this.keys()
    let payload
    try {
      ;({ payload } = await jwtVerify(token, keys, {
        issuer: this.options.issuer,
        audience: this.options.resource,
        typ: 'at+jwt',
        algorithms: ['RS256'],
        clockTolerance: 30,
        requiredClaims: ['exp', 'sub', 'client_id', 'scope'],
      }))
    } catch (error) {
      if (error instanceof errors.JWTExpired) throw new TokenRefused('The access token expired')
      if (TOKEN_ERRORS.some((type) => error instanceof type))
        throw new TokenRefused('The access token is not valid for this server')
      // Anything else (network, unreadable key set) says nothing about the token.
      throw new VerifierUnavailable('Cannot read the signing keys')
    }
    if (typeof payload.client_id !== 'string' || typeof payload.scope !== 'string')
      throw new TokenRefused('The access token is not valid for this server')
    return {
      token,
      clientId: payload.client_id,
      scopes: payload.scope.split(/\s+/).filter(Boolean),
      expiresAt: payload.exp,
      resource: new URL(this.options.resource),
      resourceMetadataUrl: this.metadataUrl,
    }
  }
}

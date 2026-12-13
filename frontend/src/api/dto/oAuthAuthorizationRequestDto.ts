import type { OAuthRedirectKind } from './oAuthRedirectKind.ts'

/**
 * What the consent screen shows, read from a validated authorization request
 */
export interface OAuthAuthorizationRequestDto {
  /** The application's public client_id */
  clientId: string
  /** The name its owner registered — not verified by the platform */
  applicationName: string
  /** The redirect_uri as sent, found among the registered ones */
  redirectUri: string
  /** The kind of the registered address it matched */
  redirectKind: OAuthRedirectKind
  /** Scopes the server knows among those asked (openid, profile, email) */
  scopes: string[]
  /** Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207) */
  denyRedirectUri: string
}

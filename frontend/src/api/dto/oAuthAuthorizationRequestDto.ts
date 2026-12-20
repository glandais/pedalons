import type { OAuthAuthorizeDecision } from './oAuthAuthorizeDecision.ts'
import type { OAuthClientKind } from './oAuthClientKind.ts'
import type { OAuthRedirectKind } from './oAuthRedirectKind.ts'
import type { OAuthScope } from './oAuthScope.ts'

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
  /** The scopes the application asks for, closed under the ladder read < participate < content < team_admin (asking for content gives read, participate and content), in the canonical order (docs/LEDGER_*.md API-270) */
  scopes: OAuthScope[]
  /** Where « Refuser » sends the browser: redirect_uri with error=access_denied, state and iss (RFC 9207) */
  denyRedirectUri: string
  /** The scopes the member never accepted from this application: all of them without a remembered consent, else those the consent lacks. The screen marks them « new » when they are not all of scopes. */
  newScopes: OAuthScope[]
  /** What to do: ASK shows the consent screen; ISSUE approves without a screen (POST /api/oauth/authorize with remembered=true); RETURN_ERROR sends the browser to errorRedirectUri without a click; OFFER_RETURN offers a card and a click to it, never an automatic redirect. */
  decision: OAuthAuthorizeDecision
  /** redirect_uri with the error of prompt=none (login_required or consent_required), state and iss. Present with RETURN_ERROR and OFFER_RETURN, and as the fallback of ISSUE under prompt=none. */
  errorRedirectUri?: string
  /** REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted */
  clientKind: OAuthClientKind
  /** Whether approving remembers the consent, so that the screen does not come back: only a declared application towards a plain https address */
  remembersConsent: boolean
  /** METADATA_DOCUMENT only: the host serving the document, the only guarantee of the name */
  clientHost?: string
  /** The host the code goes to, for an http or https address; null for a private scheme */
  redirectHost?: string
}

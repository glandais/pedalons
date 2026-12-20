import type { Instant } from './instant.ts'
import type { OAuthClientKind } from './oAuthClientKind.ts'
import type { OAuthScope } from './oAuthScope.ts'

/**
 * An application the current user authorized, and what they gave it
 */
export interface AuthorizedApplicationDto {
  /** Public client_id of the application */
  clientId: string
  /** The name its owner registered, not verified by the platform; the client_id for an application deleted and not swept yet */
  applicationName: string
  /** What the user accepted, in the canonical order; without a remembered consent, the union of what its live accesses hold */
  scopes: OAuthScope[]
  /** Whether a consent is remembered: false for an access opened before the scopes existed or by an app 1.0.0 to 1.3.5, which will ask again */
  remembered: boolean
  /** The first consent, else the oldest live access of the application */
  authorizedAt: Instant
  /** The most recent use of the consent or of a live access */
  lastUsedAt?: Instant
  /** Live accesses of this application for this user */
  activeSessions: number
  /** REGISTERED: declared by a member, not vetted; BUILTIN: the platform's own local MCP package; METADATA_DOCUMENT: described by the document its client_id points to, not vetted */
  clientKind: OAuthClientKind
  /** METADATA_DOCUMENT only: the host serving the document describing the application */
  clientHost?: string
}

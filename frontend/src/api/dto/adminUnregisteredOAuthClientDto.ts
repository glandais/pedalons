import type { Instant } from './instant.ts'
import type { OAuthClientKind } from './oAuthClientKind.ts'

/**
 * Admin view of an OAuth application in no table, per domain: no owner
 */
export interface AdminUnregisteredOAuthClientDto {
  /** Public client_id */
  clientId: string
  name: string
  clientKind: OAuthClientKind
  /** Domain ID (TSID) */
  domainId: string
  /** Domain hostname */
  domainName: string
  /** Members holding a live access through it */
  authorizedMembers: number
  lastUsedAt: Instant
}

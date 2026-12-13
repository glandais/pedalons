import type { Instant } from './instant.ts'

/**
 * Admin view of a declared OAuth application, with its owner
 */
export interface AdminOAuthClientDto {
  /** Application ID (TSID) */
  id: string
  /** Public client_id */
  clientId: string
  name: string
  redirectUris: string[]
  /** Domain ID (TSID) */
  domainId: string
  /** Domain hostname */
  domainName: string
  /** Owner ID (TSID) */
  ownerId: string
  ownerDisplayName: string
  ownerEmail: string
  createdAt: Instant
  updatedAt: Instant
  /** Members holding a live access through it */
  authorizedMembers: number
}

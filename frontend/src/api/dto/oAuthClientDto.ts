import type { Instant } from './instant.ts'

/**
 * An application the current user declared
 */
export interface OAuthClientDto {
  /** Application ID (TSID), for PUT and DELETE */
  id: string
  /** Public client_id, generated */
  clientId: string
  name: string
  /** As stored: normalized */
  redirectUris: string[]
  createdAt: Instant
  updatedAt: Instant
  /** Members holding a live access through it — a count, never who */
  authorizedMembers: number
}

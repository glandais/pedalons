import type { Instant } from './instant.ts'

/**
 * The team's invitation link
 */
export interface TeamInviteLinkDto {
  /** Whether the team has a usable link */
  active: boolean
  /** The link to share. Whoever holds it can join the team */
  url?: string
  /** When the link stops working */
  expiresAt?: Instant
}

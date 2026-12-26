import type { Instant } from './instant.ts'

/**
 * One message of what a report of a message quotes
 */
export interface ModerationQuoteDto {
  /** Name of its author when it was reported */
  authorName: string
  /** Its text; null when the reporter did not see it (deleted, hidden) */
  text?: string
  /** When it was sent */
  sentAt: Instant
  /** Whether it is the reported one */
  reported: boolean
}

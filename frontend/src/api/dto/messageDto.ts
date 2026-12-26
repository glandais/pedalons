import type { Instant } from './instant.ts'
import type { MessageKind } from './messageKind.ts'
import type { MessageMask } from './messageMask.ts'
import type { PublicUserDto } from './publicUserDto.ts'
import type { Uuid } from './uuid.ts'

/**
 * A message of a conversation, as this reader gets it
 */
export interface MessageDto {
  /** Message ID (TSID) */
  id: string
  /** Its place in the conversation, without a gap */
  seq: number
  /** Number of its last change */
  rev: number
  /** What it is */
  kind: MessageKind
  /** Who wrote it; null for a line of the site itself */
  author?: PublicUserDto
  /** The id its author's device drew for it; to its author only */
  clientId?: Uuid
  /** Its text, plain; null when mask says why it is not shown */
  text?: string
  /** Place of the message it answers */
  replyToSeq?: number
  /** When it was sent */
  createdAt: Instant
  /** When its author last corrected it */
  editedAt?: Instant
  /** Why the text is not shown: DELETED, HIDDEN by reports, REPORTED by this reader, or BLOCKED, its author being someone they blocked */
  mask?: MessageMask
}

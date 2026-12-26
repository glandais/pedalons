import type { ConversationNotifyLevel } from './conversationNotifyLevel.ts'
import type { ConversationReadPolicy } from './conversationReadPolicy.ts'
import type { ConversationState } from './conversationState.ts'
import type { Instant } from './instant.ts'
import type { MessageDto } from './messageDto.ts'

/**
 * A conversation the caller reads, and where they are in it
 */
export interface ConversationDto {
  /** Conversation ID (TSID) */
  id: string
  /** Slug of its team */
  teamSlug: string
  /** Name of its team */
  teamName: string
  /** Slug of the ride it is about */
  rideSlug: string
  /** Name of the ride it is about */
  rideName: string
  /** When that ride leaves */
  rideDateTime: Instant
  /** ID (TSID) of the ride's group; null for the whole ride */
  groupId?: string
  /** Name of that group; null for the whole ride, or a deleted group */
  groupName?: string
  /** Who reads it: TEAM, everybody in it; REGISTERED, the group's people */
  audience: ConversationReadPolicy
  /** How many people read it, the caller included; absent from a list */
  readerCount?: number
  /** OPEN, or closed by an organizer */
  state: ConversationState
  /** Whether the caller writes in it: false once closed, or 30 days after the ride */
  canWrite: boolean
  /** Whether the caller closes it and deletes anyone's message */
  canModerate: boolean
  /** Place of the last message */
  lastSeq: number
  /** Number of the last change, for sinceRev */
  lastRev: number
  /** Place of the last message the caller read */
  lastReadSeq: number
  /** How many messages they have not read */
  unread: number
  /** Whether it is about something they take part in: its unread messages count on the badge, the others only show a dot */
  followed: boolean
  /** What is pushed to them, their choice or the default */
  notifyLevel: ConversationNotifyLevel
  /** Until when they paused the pushes of this conversation */
  mutedUntil?: Instant
  /** When the last message was sent */
  lastMessageAt?: Instant
  /** The last message; absent outside a list */
  lastMessage?: MessageDto
}

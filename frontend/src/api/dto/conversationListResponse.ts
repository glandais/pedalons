import type { ConversationDto } from './conversationDto.ts'

/**
 * The conversations of the caller, most recent first
 */
export interface ConversationListResponse {
  /** Whether any team of the caller has messaging: without, show no entry */
  available: boolean
  /** Unread messages of the followed conversations */
  unread: number
  /** Whether another conversation has unread messages */
  otherUnread: boolean
  /** The conversations */
  items: ConversationDto[]
}

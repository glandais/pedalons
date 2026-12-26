import type { ConversationNotifyLevel } from './conversationNotifyLevel.ts'
import type { Instant } from './instant.ts'

/**
 * What the caller wants pushed of a conversation; replaces both fields
 */
export interface ConversationNotificationsRequest {
  /** ALL, MENTIONS (answers to one's own messages) or NONE; null for the default */
  level?: ConversationNotifyLevel
  /** Pause every push until then; null for no pause */
  mutedUntil?: Instant
}

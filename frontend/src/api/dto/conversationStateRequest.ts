/**
 * Closes a conversation to new messages, or opens it again
 */
export interface ConversationStateRequest {
  /** Whether it takes messages */
  open: boolean
}

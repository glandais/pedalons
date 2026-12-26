/**
 * How far the caller read a conversation
 */
export interface ConversationReadRequest {
  /**
   * Place (seq) of the last message read; never goes back
   * @minimum 0
   */
  seq: number
}

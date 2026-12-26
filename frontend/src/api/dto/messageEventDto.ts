/**
 * A conversation changed, or the person read it on another device
 */
export interface MessageEventDto {
  /** ID (TSID) of the conversation */
  conversationId: string
  /** Number of the change: ask for sinceRev unless you are already there. Absent when only the person's own reading mark moved */
  rev?: number
}

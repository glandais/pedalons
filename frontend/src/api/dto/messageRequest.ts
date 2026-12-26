import type { Uuid } from './uuid.ts'

/**
 * A message to send
 */
export interface MessageRequest {
  /** Drawn by the device for this message and kept until it is answered: sent again under the same id, it is still one message */
  clientId: Uuid
  /**
   * The text, plain
   * @maxLength 5000
   * @pattern \S
   */
  text: string
  /** Place (seq) of the message it answers */
  replyToSeq?: number
}

/**
 * The corrected text of a message
 */
export interface MessageEditRequest {
  /**
   * The text, plain
   * @maxLength 5000
   * @pattern \S
   */
  text: string
}

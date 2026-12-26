/**
 * The whole text of one group: a field left out is emptied, both empty removes the text
 */
export interface RideStoryRequest {
  /**
   * Who came, in words, up to 120 characters
   * @maxLength 120
   */
  turnout?: string
  /**
   * How the ride went, plain text, up to 2000 characters
   * @maxLength 2000
   */
  text?: string
  /** The version of the text being replaced; omitted when none was seen. A mismatch is a 409 RIDE_STORY_CONFLICT. */
  expectedVersion?: number
}

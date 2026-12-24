/**
 * A short message to the people registered to a ride
 */
export interface RideMessageRequest {
  /**
   * Plain text; line breaks and runs of spaces are flattened to one space
   * @maxLength 280
   * @pattern \S
   */
  message: string
  /** ID (TSID) of the one group to write to; absent for every group */
  groupId?: string
}

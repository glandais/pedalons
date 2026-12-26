/**
 * One person's tick
 */
export interface RollCallMark {
  /**
   * User ID (TSID)
   * @pattern \S
   */
  userId: string
  /** Whether the person is there */
  present: boolean
}

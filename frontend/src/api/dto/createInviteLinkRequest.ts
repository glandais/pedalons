/**
 * Create the team's invitation link
 */
export interface CreateInviteLinkRequest {
  /**
   * How many days the link stays usable, from now
   * @minimum 1
   * @maximum 90
   */
  validityDays: number
}

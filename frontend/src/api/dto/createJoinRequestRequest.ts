/**
 * Ask to join a team
 */
export interface CreateJoinRequestRequest {
  /**
   * Optional free text for the team's administrators, up to 280 characters. Erased when the request is answered or withdrawn; a report of the request keeps its own copy
   * @maxLength 280
   */
  message?: string
}

/**
 * A team site to go back to once the e-mailed link is followed
 */
export interface CentralReturnRequest {
  /**
   * alias:<id>, the client_id of the sign-in request
   * @maxLength 40
   * @pattern \S
   */
  clientId: string
  /**
   * A path on that site
   * @maxLength 1000
   */
  next?: string
}

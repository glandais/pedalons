/**
 * Completes a GPS service connection started by the mobile app
 */
export interface GpsCompleteRequest {
  /**
   * Authorization code the OAuth callback handed to the app
   * @maxLength 4000
   * @pattern \S
   */
  code: string
  /**
   * OAuth state the callback handed to the app
   * @maxLength 100
   * @pattern \S
   */
  state: string
}

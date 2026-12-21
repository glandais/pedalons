/**
 * Request for passkey authentication options
 */
export interface PasskeyAuthenticationRequest {
  /**
   * Ignored: the options are the same for everyone
   * @deprecated
   * @maxLength 250
   */
  email?: string
}

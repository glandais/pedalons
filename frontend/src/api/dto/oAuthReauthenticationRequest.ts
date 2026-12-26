/**
 * The authorization request a re-authentication ticket is taken for
 */
export interface OAuthReauthenticationRequest {
  /**
   * client_id of the request
   * @maxLength 255
   * @pattern \S
   */
  clientId: string
  /**
   * redirect_uri of the request
   * @maxLength 2000
   * @pattern \S
   */
  redirectUri: string
  /**
   * code_challenge of the request
   * @pattern ^[A-Za-z0-9_-]{43}$
   */
  codeChallenge: string
  /**
   * state of the request, absent when it has none
   * @maxLength 500
   */
  state?: string
  /**
   * scope of the request, absent when it has none
   * @maxLength 500
   */
  scope?: string
  /**
   * nonce of the request, absent when it has none
   * @maxLength 500
   */
  nonce?: string
  /**
   * resource of the request, absent when it has none
   * @maxLength 300
   */
  resource?: string
}

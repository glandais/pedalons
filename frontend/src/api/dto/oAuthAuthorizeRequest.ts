/**
 * Approval of an OAuth 2.0 authorization request by the signed-in user
 */
export interface OAuthAuthorizeRequest {
  /**
   * The client_id of an application declared in Profile > Devices and services > My applications
   * @maxLength 255
   * @pattern \S
   */
  clientId: string
  /**
   * Where the code is sent (redirect_uri): one of the application's registered return addresses, exactly; any port for a loopback one
   * @maxLength 2000
   * @pattern \S
   */
  redirectUri: string
  /**
   * PKCE challenge (code_challenge): BASE64URL(SHA-256(code_verifier))
   * @pattern ^[A-Za-z0-9_-]{43}$
   */
  codeChallenge: string
  /**
   * PKCE method (code_challenge_method): S256 only
   * @pattern ^S256$
   */
  codeChallengeMethod: string
  /**
   * Opaque value given back to the application with the code (state)
   * @maxLength 500
   */
  state?: string
  /** Must be true: the user confirmed, on this screen or, with remembered, on an earlier one that named the application, where the code goes and its scopes */
  confirmed: boolean
  /**
   * Space-separated scopes (scope): openid, profile, email, read, participate, content, team_admin, case sensitive. Required since 21.0.0 on /oauth/authorize; a body without it comes from an app 1.0.0 to 1.3.5 and is granted every scope, without remembering it. Present and unknown or empty: OAUTH_SCOPE_INVALID. With openid, the exchange also returns an id_token.
   * @maxLength 500
   */
  scope?: string
  /**
   * Value copied into the id_token (nonce); only with the openid scope
   * @maxLength 500
   */
  nonce?: string
  /** True to approve without the consent screen (the decision ISSUE of GET /api/oauth/authorize): the server checks the member's remembered consent covers the scopes and that the return address is a plain https one, else OAUTH_CONSENT_REQUIRED. Absent or false: the member pressed « Autoriser », and the consent is remembered. */
  remembered?: boolean
  /**
   * The resource (RFC 8707) the access token is for, as sent to /oauth/authorize; one value at most, among the resources the server knows, else OAUTH_TARGET_INVALID
   * @maxLength 300
   */
  resource?: string
}

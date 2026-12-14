/**
 * The member confirms signing a team site in
 */
export interface CentralSignInAuthorizeRequest {
  /**
   * alias:<id>, from the request
   * @maxLength 40
   * @pattern \S
   */
  clientId: string
  /**
   * @maxLength 100
   * @pattern \S
   */
  state: string
  /**
   * @maxLength 100
   * @pattern \S
   */
  codeChallenge: string
  /**
   * S256
   * @maxLength 10
   * @pattern \S
   */
  codeChallengeMethod: string
}

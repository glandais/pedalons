import type { CentralReturnRequest } from './centralReturnRequest.ts'

/**
 * User registration request
 */
export interface RegisterRequest {
  /**
   * Email address
   * @maxLength 250
   * @pattern \S
   */
  email: string
  /**
   * Display name
   * @minLength 1
   * @maxLength 200
   * @pattern \S
   */
  displayName: string
  /** The member accepted the terms of service. Required, and must be true: the sign-up form asks for it with a checkbox. */
  acceptTerms: boolean
  /** Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site. */
  returnTo?: CentralReturnRequest
}

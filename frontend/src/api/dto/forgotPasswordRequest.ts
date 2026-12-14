import type { CentralReturnRequest } from './centralReturnRequest.ts'

/**
 * Forgot password request
 */
export interface ForgotPasswordRequest {
  /**
   * Email address
   * @maxLength 250
   * @pattern \S
   */
  email: string
  /** Only from the main site's sign-in screen opened by a team site: where to go back once the e-mailed link is followed (docs/LEDGER_*.md API-269). Ignored when it names no usable team site. */
  returnTo?: CentralReturnRequest
}

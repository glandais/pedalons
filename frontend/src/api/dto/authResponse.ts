import type { CentralContinuationDto } from './centralContinuationDto.ts'
import type { UserDto } from './userDto.ts'

/**
 * Authentication response
 */
export interface AuthResponse {
  /** JWT access token */
  accessToken?: string
  /** Token expiry in seconds */
  expiresIn?: number
  /** Authenticated user */
  user?: UserDto
  /** Refresh token, for mobile clients; absent when the request comes from a browser (it sent an Origin header), which has the HttpOnly cookie. On a refresh, the rotated token — absent when the refresh came within the grace of a rotation made by another one, whose token stands. */
  refreshToken?: string
  /** After an activation or a password reset started on a team site: where to continue. Absent otherwise (docs/LEDGER_*.md API-269). */
  continueTo?: CentralContinuationDto
}

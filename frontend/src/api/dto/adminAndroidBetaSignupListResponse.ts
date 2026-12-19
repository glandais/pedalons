import type { AdminAndroidBetaSignupDto } from './adminAndroidBetaSignupDto.ts'

/**
 * Paginated Android beta sign-up list response
 */
export interface AdminAndroidBetaSignupListResponse {
  /** Sign-ups, newest first */
  items: AdminAndroidBetaSignupDto[]
  /** Total number of sign-ups */
  total: number
  /** Current page number */
  page: number
  /** Page size */
  size: number
}

import type { Instant } from './instant.ts'

/**
 * Admin view of an Android beta sign-up, with its member
 */
export interface AdminAndroidBetaSignupDto {
  /** Sign-up ID (TSID) */
  id: string
  /** Member ID (TSID) */
  userId: string
  displayName: string
  email: string
  /** Domain hostname */
  domainName: string
  createdAt: Instant
  /** When an admin ticked the member as added to the testers' Google group */
  groupAddedAt?: Instant
  /** When the store link is to be mailed; absent when none is owed */
  linkDueAt?: Instant
  /** The last time the store link was mailed */
  linkSentAt?: Instant
}

import type { Instant } from './instant.ts'
import type { JoinRequestStatus } from './joinRequestStatus.ts'

/**
 * Where the caller's request to join a team stands
 */
export interface JoinRequestDto {
  /** PENDING or DECLINED */
  status: JoinRequestStatus
  /** When the request was sent */
  createdAt: Instant
  /** When the person may ask again, for DECLINED only */
  retryAt?: Instant
}

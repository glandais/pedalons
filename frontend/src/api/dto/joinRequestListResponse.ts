import type { TeamJoinRequestDto } from './teamJoinRequestDto.ts'

/**
 * Paginated list of a team's pending join requests, oldest first
 */
export interface JoinRequestListResponse {
  /** Pending requests */
  requests: TeamJoinRequestDto[]
  /** Total number of pending requests */
  total: number
  /** Current page (0-indexed) */
  page: number
  /** Page size */
  size: number
}

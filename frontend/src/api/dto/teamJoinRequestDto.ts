import type { Instant } from './instant.ts'
import type { PublicUserDto } from './publicUserDto.ts'

/**
 * A pending request to join a team
 */
export interface TeamJoinRequestDto {
  /** Request ID (TSID) */
  id: string
  /** Who is asking */
  user: PublicUserDto
  /** What they wrote, as plain text */
  message?: string
  /** When the request was sent */
  createdAt: Instant
}

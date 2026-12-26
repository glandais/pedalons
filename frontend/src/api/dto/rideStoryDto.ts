import type { Instant } from './instant.ts'
import type { PublicUserDto } from './publicUserDto.ts'

/**
 * After the ride: who came and how it went
 */
export interface RideStoryDto {
  /** Free text, never a number to add up */
  turnout?: string
  /** Plain text about the ride, no markdown */
  text?: string
  /** The last person who wrote */
  author: PublicUserDto
  /** Whether they were the group's capitaine when they wrote */
  authorIsLeader: boolean
  /** Whether the caller may report this text */
  canReport: boolean
  updatedAt: Instant
  /** To send back as expectedVersion */
  version: number
}

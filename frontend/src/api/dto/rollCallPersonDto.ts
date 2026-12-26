import type { PublicUserDto } from './publicUserDto.ts'

/**
 * One person registered in the group
 */
export interface RollCallPersonDto {
  /** The person */
  user: PublicUserDto
  /** Whether they are ticked as there */
  present: boolean
}

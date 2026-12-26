import type { Instant } from './instant.ts'
import type { RollCallPersonDto } from './rollCallPersonDto.ts'

/**
 * The roll call of one group
 */
export interface RollCallDto {
  /** Everyone registered in the group, by name */
  people: RollCallPersonDto[]
  /** How many of them are ticked */
  presentCount: number
  /** When the roll call closes */
  closesAt: Instant
}

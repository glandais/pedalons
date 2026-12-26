import type { Instant } from './instant.ts'

/**
 * When a group's roll call is open: from opensAt, up to closesAt excluded
 */
export interface RollCallWindowDto {
  /** When the roll call opens */
  opensAt: Instant
  /** When the roll call closes */
  closesAt: Instant
}

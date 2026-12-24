import type { LocalTime } from './localTime.ts'
import type { Practice } from './practice.ts'
import type { PublicUserDto } from './publicUserDto.ts'

/**
 * Ride template group information
 */
export interface RideTemplateGroupDto {
  /** Group ID (TSID) */
  id: string
  /** Group name */
  name: string
  time?: LocalTime
  /** Average speed in km/h */
  averageSpeed?: number
  /** Maximum participants. Null when the team does not manage group sizes (TeamDetailDto.enableGroupCapacity). */
  maxParticipants?: number
  /** Sort order */
  sortOrder: number
  /** What the group rides, when the organiser said so; absent otherwise. */
  practice?: Practice
  /** Slug of the route the group keeps, copied onto the rides created from the template. Null: none, or it can no longer be used (routeUnavailable). */
  routeSlug?: string
  /** The member the group keeps as its leader. Null: none — render nothing, never the template's creator —, or they left the team (leaderUnavailable), or the team has no capitaines (TeamDetailDto.enableGroupLeader). */
  leader?: PublicUserDto
  /** A route is stored but cannot be used: deleted, or TEAM while the template is not. */
  routeUnavailable: boolean
  /** A leader is stored but is no longer a member of the team. False when the team has no capitaines. */
  leaderUnavailable: boolean
}

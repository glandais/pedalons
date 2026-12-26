import type { Instant } from './instant.ts'
import type { TeamTier } from './teamTier.ts'
import type { Visibility } from './visibility.ts'

/**
 * Admin team view with domain info
 */
export interface AdminTeamDto {
  /** Team ID (TSID) */
  id: string
  /** Team name */
  name: string
  /** Team URL slug */
  slug: string
  /** Domain ID this team belongs to */
  domainId: string
  /** Domain hostname */
  domainName: string
  /** Team visibility */
  visibility: Visibility
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  visibilityEditable?: boolean
  /** Whether any domain user can join this team freely */
  joinable: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  addMemberAllowed?: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  enableRoutePlanner?: boolean
  /**
   * Always true since 16.11.0, optional since 18.0.0: still sent for the mobile builds that require it, removed later.
   * @deprecated
   */
  publicContentAllowed?: boolean
  /** The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps */
  tier: TeamTier
  /** Why the team has its plan, for the platform admin only */
  tierNote?: string
  /** Whether its rides have discussions instead of comments */
  messagingEnabled: boolean
  /** Is team soft-deleted */
  deleted: boolean
  /** Number of members */
  memberCount: number
  /** Team creation timestamp */
  createdAt: Instant
}

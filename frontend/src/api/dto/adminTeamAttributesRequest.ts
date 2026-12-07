import type { TeamTier } from './teamTier.ts'

/**
 * Platform admin request to update team governance attributes
 */
export interface AdminTeamAttributesRequest {
  /** The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team). */
  tier?: TeamTier
  /**
   * Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
   * @maxLength 500
   */
  tierNote?: string
}

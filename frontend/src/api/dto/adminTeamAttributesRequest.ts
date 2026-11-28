import type { TeamTier } from './teamTier.ts'

/**
 * Platform admin request to update team governance attributes
 */
export interface AdminTeamAttributesRequest {
  /**
   * Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
   * @deprecated
   */
  visibilityEditable?: boolean
  /**
   * Deprecated: team admins now set it through TeamRequest.joinable. Still applied when present, so an older client keeps working; omitted: left as it is.
   * @deprecated
   */
  joinable?: boolean
  /**
   * Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
   * @deprecated
   */
  addMemberAllowed?: boolean
  /**
   * Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
   * @deprecated
   */
  enableRoutePlanner?: boolean
  /**
   * Ignored since 16.11.0 (always true); kept so that older clients still send a valid request.
   * @deprecated
   */
  publicContentAllowed?: boolean
  /** The team's plan: FREE caps the members and the route planner saves, UNLOCKED lifts both caps. Omitted: left as it is (FREE for a new team). */
  tier?: TeamTier
  /**
   * Why the team has its plan, for the platform admin only (« club pilote », « offert par … »). Omitted: left as it is; blank clears it.
   * @maxLength 500
   */
  tierNote?: string
}

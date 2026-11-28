import type { TeamDetailDto } from '@/api/dto'
import { ApiClientError } from '@/lib/apiError'

/**
 * Whether a free team has used up its member places. `memberLimit` is null on an unlocked team,
 * and the backend refuses a join, an addition or an invitation at the cap with
 * TEAM_MEMBER_LIMIT_REACHED (docs/LEDGER_*.md BILL-10). Pending invitations also count against
 * the cap when inviting, which is `isInvitationBlocked`'s business: this one is the rule for a join
 * and an acceptance, which count active members only.
 */
export function isTeamFull(team: Pick<TeamDetailDto, 'memberLimit' | 'memberCount'>): boolean {
  return team.memberLimit != null && team.memberCount >= team.memberLimit
}

/** The error code the server answers with when a team has no room left (409). */
export const TEAM_MEMBER_LIMIT_REACHED = 'TEAM_MEMBER_LIMIT_REACHED'

/**
 * Whether a team takes no new invitation: the server counts members *and* pending invitations
 * against the cap (`TeamMemberLimit.requireRoomForInvitation`), so the members page, which lists
 * the pending ones, passes their number.
 */
export function isInvitationBlocked(
  team: Pick<TeamDetailDto, 'memberLimit' | 'memberCount'>,
  pendingInvitations: number
): boolean {
  return team.memberLimit != null && team.memberCount + pendingInvitations >= team.memberLimit
}

/** True when the 409 is the member-limit refusal, whatever the call that got it. */
export function isMemberLimitError(error: unknown): boolean {
  return error instanceof ApiClientError && error.error?.code === TEAM_MEMBER_LIMIT_REACHED
}

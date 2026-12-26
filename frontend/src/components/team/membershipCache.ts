import type { QueryClient } from '@tanstack/react-query'
import { getGetTeamQueryKey, getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import { getGetMembersQueryKey } from '@/api/endpoints/team-members/team-members'
import { invalidateTeamDashboard } from '@/lib/teamDashboardCache'

/**
 * Everything that shows the reader's membership of a team, for one that was decided elsewhere (a
 * request accepted by an administrator, docs/LEDGER_*.md API-341): the team, its members, the team
 * lists (the switcher's and the home's included, same key prefix) and the dashboard.
 */
export function invalidateMembership(queryClient: QueryClient, teamSlug: string): void {
  void queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(teamSlug) })
  void queryClient.invalidateQueries({ queryKey: getGetMembersQueryKey(teamSlug) })
  void queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() })
  invalidateTeamDashboard(queryClient, teamSlug)
}

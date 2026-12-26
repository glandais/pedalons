import { invalidateConversations } from '@/lib/messaging/messagingCache'
import type { QueryClient } from '@tanstack/react-query'
import {
  getListAllPublicationsQueryKey,
  getListPublicationsQueryKey,
} from '@/api/endpoints/publications/publications'
import { getListMyParticipationsQueryKey } from '@/api/endpoints/users/users'
import { getGetEventsQueryKey, getGetTeamEventsQueryKey } from '@/api/endpoints/calendar/calendar'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'

/**
 * Everything that shows whether the user rides, after they joined or left a ride or a trip —
 * wherever they did it from. The feeds carry the « J'y vais » badge and the « Je participe » filter, the home page
 * « Ma prochaine sortie », the team dashboard « Vos prochaines sorties » and the fill of each group,
 * the calendars their registration. Left out, each stayed stale until a
 * reload: leaving from the home card kept the badge on the feed right below it.
 *
 * A list still on its way to a screen not shown yet (« Je participe » just tapped) has no observer:
 * the invalidation does not refetch it, and its answer, from before the change, would land as fresh.
 * It is cancelled first, so the screen reads it anew (docs/LEDGER_*.md WEB-338).
 */
export function invalidateRegistration(queryClient: QueryClient, teamSlug: string): void {
  // Joining a group opens its channel, leaving closes it: whoever may read it just changed (MSG-2).
  invalidateConversations(queryClient)
  for (const queryKey of [
    getListAllPublicationsQueryKey(),
    getListPublicationsQueryKey(teamSlug),
    getListMyParticipationsQueryKey(),
    getGetEventsQueryKey(),
    getGetTeamEventsQueryKey(teamSlug),
    getGetTeamDashboardQueryKey(teamSlug),
  ]) {
    void queryClient.cancelQueries({ queryKey, type: 'inactive' })
    void queryClient.invalidateQueries({ queryKey })
  }
}

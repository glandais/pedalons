import { useGetRideConversations } from '@/api/endpoints/messaging/messaging'
import { LIST_REQUEST } from '@/lib/listQuery'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'

/** The discussion's section on the ride's page: « Discussion » at its head leads to it. */
export const DISCUSSION_ANCHOR = 'discussion'

/** The discussion of a ride and the channels of its groups, as the reader may see them. */
export function useRideConversations(teamSlug: string, rideSlug: string) {
  return useGetRideConversations(teamSlug, rideSlug, {
    // Holds a text: never in a page the server renders (docs/LEDGER_*.md MSG-2).
    query: { refetchOnWindowFocus: 'always', meta: { [CLIENT_ONLY_QUERY]: true } },
    request: LIST_REQUEST,
  })
}

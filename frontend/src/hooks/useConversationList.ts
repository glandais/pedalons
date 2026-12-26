import { useListMyConversations } from '@/api/endpoints/messaging/messaging'
import { LIST_REQUEST } from '@/lib/listQuery'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import { selectIsAuthenticated, useAuthStore } from '@/store/authStore'
import { useMessagingStore } from '@/store/messagingStore'

/** As the bell, when the change stream is down. */
const FALLBACK_POLL_MS = 60_000

/** The reader's conversations: the badge of the header and the Messages page, one query for both. */
export function useConversationList() {
  const isAuthenticated = useAuthStore(selectIsAuthenticated)
  const live = useMessagingStore((state) => state.live)
  return useListMyConversations({
    query: {
      enabled: isAuthenticated,
      // Holds a text: never in a page the server renders (docs/LEDGER_*.md MSG-2).
      meta: { [CLIENT_ONLY_QUERY]: true },
      refetchOnWindowFocus: true,
      // Without messaging in any of their teams, nothing to look for more often than a visit.
      refetchInterval: (query) => (live || !query.state.data?.available ? false : FALLBACK_POLL_MS),
    },
    request: LIST_REQUEST,
  })
}

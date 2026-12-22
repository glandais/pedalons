import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import {
  getListMyNotificationsQueryKey,
  useCountMyUnreadNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/api/endpoints/notifications/notifications'
import { invalidateNotifications } from '@/lib/notificationInvalidation'
import { useAuthStore, selectIsAuthenticated } from '@/store/authStore'

/**
 * How often the bell re-asks for the unread count. The plan has no realtime channel in phase 1
 * (`docs/plans/archive/2026-09-18-notifications.md` §9): clients poll this cheap endpoint on focus and at
 * most once a minute. Shortening it buys very little and costs one request per minute per open tab.
 */
const UNREAD_POLL_INTERVAL_MS = 60_000

function useInvalidateNotifications() {
  const queryClient = useQueryClient()
  return useCallback(() => invalidateNotifications(queryClient), [queryClient])
}

/** The unread count as last read, undefined before the first answer. */
function useUnreadCount(): number | undefined {
  const isAuthenticated = useAuthStore(selectIsAuthenticated)

  const { data } = useCountMyUnreadNotifications({
    query: {
      enabled: isAuthenticated,
      refetchOnWindowFocus: true,
      refetchInterval: UNREAD_POLL_INTERVAL_MS,
      staleTime: UNREAD_POLL_INTERVAL_MS,
    },
  })

  return data?.count
}

/**
 * The unread badge. Only queried for a signed-in visitor — the endpoint 401s otherwise, and the
 * bell isn't rendered anyway.
 */
export function useUnreadNotificationCount() {
  return useUnreadCount() ?? 0
}

/**
 * The bell's own unread badge: when the count moves from one known value to another, every page of
 * the list is out of date, the notifications page's included (docs/LEDGER_*.md WEB-387). The first
 * value changes nothing: the list may just have been read. For the bell alone: `Layout` reads the
 * count too, through {@link useUnreadNotificationCount}, and would invalidate a second time.
 */
export function useBellUnreadCount() {
  const queryClient = useQueryClient()
  const count = useUnreadCount()
  const previous = useRef(count)
  useEffect(() => {
    const before = previous.current
    previous.current = count
    if (before === undefined || count === undefined || before === count) return
    // The list only, not the count that has just been read
    void queryClient.invalidateQueries({ queryKey: getListMyNotificationsQueryKey() })
  }, [count, queryClient])
  return count ?? 0
}

/**
 * Marking read, from the bell or from the list. `markRead` is idempotent server-side, so an
 * already-read notification is not worth a round trip.
 */
export function useNotificationActions() {
  const invalidate = useInvalidateNotifications()
  const markReadMutation = useMarkNotificationRead({ mutation: { onSuccess: invalidate } })
  const markAllReadMutation = useMarkAllNotificationsRead({ mutation: { onSuccess: invalidate } })

  const markRead = useCallback(
    (id: string, alreadyRead: boolean) => {
      if (alreadyRead) return
      markReadMutation.mutate({ notificationId: id })
    },
    [markReadMutation]
  )

  return {
    markRead,
    markAllRead: () => markAllReadMutation.mutate(undefined),
    isMarkingAllRead: markAllReadMutation.isPending,
  }
}

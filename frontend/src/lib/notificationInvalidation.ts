import type { QueryClient } from '@tanstack/react-query'
import {
  getCountMyUnreadNotificationsQueryKey,
  getListMyNotificationsQueryKey,
} from '@/api/endpoints/notifications/notifications'

/**
 * Everything that changes when a notification is read, or settled by what was done elsewhere — an
 * invitation accepted, a report decided (docs/LEDGER_*.md NOTIF-18): the badge, and every page of
 * the list.
 */
export function invalidateNotifications(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: getCountMyUnreadNotificationsQueryKey() })
  // Prefix match: every `?page=&unreadOnly=` variant of the list shares this first key segment.
  void queryClient.invalidateQueries({ queryKey: getListMyNotificationsQueryKey() })
}

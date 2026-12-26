import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { getListJoinRequestsQueryKey } from '@/api/endpoints/team-join-requests/team-join-requests'
import type { NotificationDto } from '@/api/dto'
import { invalidateMembership } from '@/components/team/membershipCache'
import { useNotificationActions } from '@/hooks/useNotifications'
import { isUnread, joinChange } from './notificationDisplay'

/**
 * What opening a notification does besides following its link, from the bell and from the list:
 * mark it read, and drop what it says is out of date — a request to join or its answer
 * (docs/LEDGER_*.md API-341) was decided on another device.
 */
export function useOpenNotification() {
  const queryClient = useQueryClient()
  const { markRead } = useNotificationActions()

  return useCallback(
    (notification: NotificationDto) => {
      markRead(notification.id, !isUnread(notification))
      const { teamSlug } = notification
      switch (joinChange(notification)) {
        case 'requested':
          void queryClient.invalidateQueries({ queryKey: getListJoinRequestsQueryKey(teamSlug) })
          break
        case 'accepted':
          invalidateMembership(queryClient, teamSlug)
          break
        case 'declined':
          void queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(teamSlug) })
          break
      }
    },
    [markRead, queryClient]
  )
}

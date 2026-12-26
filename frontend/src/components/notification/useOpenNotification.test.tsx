import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { QueryClient, QueryClientProvider, type QueryKey } from '@tanstack/react-query'
import { NotificationChange, NotificationType, type NotificationDto } from '@/api/dto'
import { getListJoinRequestsQueryKey } from '@/api/endpoints/team-join-requests/team-join-requests'
import { getGetMembersQueryKey } from '@/api/endpoints/team-members/team-members'
import { getGetTeamDashboardQueryKey, getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import { MY_TEAMS_PARAMS } from '@/pages/home/homeFeedData'
import { useOpenNotification } from './useOpenNotification'

const markRead = vi.hoisted(() => vi.fn())
vi.mock('@/hooks/useNotifications', () => ({
  useNotificationActions: () => ({ markRead }),
}))

const keys: Record<string, QueryKey> = {
  requests: getListJoinRequestsQueryKey('club', { size: 50 }),
  team: getGetTeamQueryKey('club'),
  members: getGetMembersQueryKey('club'),
  teams: getListTeamsQueryKey(MY_TEAMS_PARAMS),
  dashboard: getGetTeamDashboardQueryKey('club'),
}

/** Opens a notification over a filled cache and says which entries it dropped. */
function dropped(type: NotificationType, changes: NotificationChange[]) {
  const client = new QueryClient()
  for (const key of Object.values(keys)) client.setQueryData(key, {})
  const { result } = renderHook(() => useOpenNotification(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  result.current({ id: 'n1', teamSlug: 'club', type, changes, read: false } as NotificationDto)
  expect(markRead).toHaveBeenLastCalledWith('n1', false)
  return Object.keys(keys).filter((name) => client.getQueryState(keys[name]!)?.isInvalidated)
}

describe('useOpenNotification (docs/LEDGER_*.md API-341)', () => {
  it.each([
    [NotificationChange.JOIN_REQUESTED, ['requests']],
    [NotificationChange.JOIN_ACCEPTED, ['team', 'members', 'teams', 'dashboard']],
    [NotificationChange.JOIN_DECLINED, ['team']],
  ])('drops what %s made stale', (change, expected) => {
    expect(dropped(NotificationType.TEAM_INVITATION, [change])).toEqual(expected)
  })

  it('drops nothing for an invitation', () => {
    expect(dropped(NotificationType.TEAM_INVITATION, [])).toEqual([])
  })
})

import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'

vi.mock('@/lib/axiosInstance', () => ({ axiosMutator: vi.fn(() => Promise.resolve({})) }))

import { getListJoinRequestsQueryKey } from '@/api/endpoints/team-join-requests/team-join-requests'
import { getGetMembersPushReachQueryKey } from '@/api/endpoints/team-members/team-members'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import type { UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'
import { joinRequestsParams, prefetchTeamMembers } from './teamMembersData'

describe('prefetchTeamMembers', () => {
  it('never reads the invitation link: its token would be written into the server HTML (API-340)', async () => {
    const client = new QueryClient()
    await prefetchTeamMembers(client, 'club', new URL('https://example.org/x'))
    const keys = client
      .getQueryCache()
      .getAll()
      .map((query) => JSON.stringify(query.queryKey))
    expect(keys.length).toBeGreaterThan(0)
    expect(keys.join()).not.toContain('invite-link')
  })

  // The requests carry names and messages: only the server pages of those who may read them.
  it.each([
    ['the Administrateur role', 'ADMIN', undefined, true],
    ['a platform admin', null, 'PLATFORM_ADMIN', true],
    ['the Organisateur role', 'ORGANIZER', undefined, false],
    ['a member', 'MEMBER', undefined, false],
  ])(
    'primes the join requests and the push reach for %s: %s / %s -> %s',
    async (_, role, platformRole, expected) => {
      useAuthStore.setState({
        isAuthenticated: true,
        user: { id: 'u1', displayName: 'Camille', platformRole } as UserDto,
      })
      const client = new QueryClient()
      client.setQueryData<unknown>(getGetTeamQueryKey('club'), { slug: 'club', role })
      client.setQueryDefaults(getGetTeamQueryKey('club'), { staleTime: Infinity })
      await prefetchTeamMembers(client, 'club', new URL('https://example.org/x'))
      const query = client
        .getQueryCache()
        .find({ queryKey: getListJoinRequestsQueryKey('club', joinRequestsParams), exact: true })
      expect(!!query).toBe(expected)
      const reach = client
        .getQueryCache()
        .find({ queryKey: getGetMembersPushReachQueryKey('club'), exact: true })
      expect(!!reach).toBe(expected)
      useAuthStore.setState({ isAuthenticated: false, user: null })
    }
  )
})

import { describe, it, expect } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { invalidateTeamPublications } from './teamDashboardCache'

describe('invalidateTeamPublications (DL17)', () => {
  it('refreshes the home feed, the calendars, the counts and the next ride too, not only the team list', () => {
    const queryClient = new QueryClient()
    const keys = [
      ['/api/teams/vc/publications', { page: 0 }],
      ['/api/publications', { page: 0, when: 'UPCOMING' }],
      ['/api/calendar/events', { from: 'a', to: 'b' }],
      ['/api/teams/vc/calendar/events', { from: 'a', to: 'b' }],
      ['/api/teams/vc/dashboard'],
      ['/api/teams/vc/publications/count', { when: 'UPCOMING' }],
      ['/api/publications/count'],
      ['/api/users/me/participations', { from: 'now', size: 1 }],
      ['/api/teams/other/calendar/events', { from: 'a', to: 'b' }],
    ]
    for (const key of keys) queryClient.setQueryData(key, {})

    invalidateTeamPublications(queryClient, 'vc')

    const invalidated = (key: unknown[]) => queryClient.getQueryState(key)?.isInvalidated
    expect(keys.slice(0, 8).every(invalidated)).toBe(true)
    expect(invalidated(keys[8])).toBe(false)
  })

  it('drops the answer of a list asked before the change, for a screen not shown yet (WEB-373)', async () => {
    const queryClient = new QueryClient()
    const queryKey = ['/api/publications', { page: 0, when: 'UPCOMING' }]
    let answer!: (rides: string[]) => void
    const prefetch = queryClient.prefetchQuery({
      queryKey,
      queryFn: () => new Promise<string[]>((resolve) => (answer = resolve)),
      staleTime: 60_000,
    })

    invalidateTeamPublications(queryClient, 'vc')
    answer(['the ride just cancelled'])
    await prefetch

    const read = await queryClient.fetchQuery({
      queryKey,
      queryFn: async () => [] as string[],
      staleTime: 60_000,
    })
    expect(read).toEqual([])
  })
})

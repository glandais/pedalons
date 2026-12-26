import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { getGetRideQueryKey, getGetRideStoriesQueryKey } from '@/api/endpoints/rides/rides'
import { invalidateTeamRideStories } from './rideStoryCache'

describe('invalidateTeamRideStories (API-347)', () => {
  it('marks the texts of that team’s rides, and nothing else', () => {
    const client = new QueryClient()
    const keys = [
      getGetRideStoriesQueryKey('t', 'a'),
      getGetRideStoriesQueryKey('t', 'b'),
      getGetRideStoriesQueryKey('t2', 'a'),
      getGetRideQueryKey('t', 'a'),
    ]
    keys.forEach((key) => client.setQueryData(key as readonly unknown[], {}))
    invalidateTeamRideStories(client, 't')
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
      true,
      true,
      false,
      false,
    ])
  })
})

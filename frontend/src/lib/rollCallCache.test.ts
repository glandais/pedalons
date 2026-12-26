import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { getGetRideQueryKey, getGetRollCallQueryKey } from '@/api/endpoints/rides/rides'
import { invalidateTeamRollCall } from './rollCallCache'

describe('invalidateTeamRollCall (API-348)', () => {
  it('forgets that team’s lists, marks its rides, and leaves the other teams alone', () => {
    const client = new QueryClient()
    const keys = [
      getGetRollCallQueryKey('t', 'a', 'g'),
      getGetRideQueryKey('t', 'a'),
      getGetRollCallQueryKey('t2', 'a', 'g'),
      getGetRideQueryKey('t2', 'a'),
    ]
    keys.forEach((key) => client.setQueryData(key as readonly unknown[], {}))
    invalidateTeamRollCall(client, 't')
    expect(keys.map((key) => client.getQueryState(key)?.isInvalidated)).toEqual([
      undefined,
      true,
      false,
      false,
    ])
  })
})

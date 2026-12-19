import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook } from '@testing-library/react'

type Team = {
  enableRides: boolean
  enablePosts: boolean
  enableTrips: boolean
  enableRoutes: boolean
}
const state = vi.hoisted(() => ({
  singleTeam: false,
  mine: undefined as { total: number; teams: Team[] } | undefined,
  site: undefined as { total: number; teams: Team[] } | undefined,
}))

vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/config/appConfig', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  isSingleTeam: () => state.singleTeam,
}))
vi.mock('@/api/endpoints/teams/teams', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useListTeams: (params: { minRole?: string }, options?: { query?: { enabled?: boolean } }) => ({
    data: options?.query?.enabled === false ? undefined : params.minRole ? state.mine : state.site,
  }),
}))

import { useHomeFeedKinds } from './homeFeedData'

const noPosts: Team = {
  enableRides: true,
  enablePosts: false,
  enableTrips: true,
  enableRoutes: true,
}

describe('useHomeFeedKinds (WEB-331)', () => {
  afterEach(() => {
    state.singleTeam = false
    state.mine = undefined
    state.site = undefined
  })

  it('drops the posts when none of the reader’s teams has them, on their own teams', () => {
    state.mine = { total: 1, teams: [noPosts] }
    const { result } = renderHook(() => useHomeFeedKinds('all', 'member'))
    expect(result.current).toEqual(['all', 'ride', 'trip'])
  })

  it('offers every kind on a multi-team site whose feed lists every team', () => {
    state.mine = { total: 1, teams: [noPosts] }
    const { result } = renderHook(() => useHomeFeedKinds('all', 'all'))
    expect(result.current).toEqual(['all', 'ride', 'post', 'trip'])
  })

  it('reads the one team of a single-team site, whatever the scope', () => {
    state.singleTeam = true
    state.mine = { total: 0, teams: [] }
    state.site = { total: 1, teams: [noPosts] }
    const { result } = renderHook(() => useHomeFeedKinds('all', 'all'))
    expect(result.current).toEqual(['all', 'ride', 'trip'])
  })

  it('offers every kind when the reader’s list is cut at its first page', () => {
    state.mine = { total: 30, teams: [noPosts] }
    const { result } = renderHook(() => useHomeFeedKinds('all', 'member'))
    expect(result.current).toEqual(['all', 'ride', 'post', 'trip'])
  })
})

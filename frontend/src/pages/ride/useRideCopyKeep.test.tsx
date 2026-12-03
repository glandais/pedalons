import { describe, it, expect, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import type { RideDto } from '@/api/dto'

const state = vi.hoisted(() => ({
  routes: [] as Array<{ slug: string }>,
  members: [] as Array<{ user: { id: string } }>,
  fail: false,
}))
vi.mock('@/hooks/useRoutesBulk', () => ({
  useRoutesBulk: () => ({
    data: { routes: state.routes },
    isLoading: false,
    failedSlugs: new Set<string>(),
  }),
}))
vi.mock('@/api/endpoints/team-members/team-members', () => ({
  getGetMembersQueryOptions: (_team: string, params: { search: string }) => ({
    queryKey: ['members', params.search],
    queryFn: async () => {
      if (state.fail) throw new Error('403')
      return { members: state.members }
    },
  }),
}))

import { useRideCopyKeep } from './rideFormData'

const RIDE = {
  groups: [
    { id: 'g1', name: 'A', routeSlug: 'monts', leader: { id: 'u1', displayName: 'Léa' } },
    { id: 'g2', name: 'B', routeSlug: 'plaine' },
  ],
} as unknown as RideDto

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
)

describe('useRideCopyKeep (WEB-271)', () => {
  it('drops the deleted route and the captain who is no longer a member', async () => {
    state.routes = [{ slug: 'monts' }]
    state.members = []
    state.fail = false
    const { result } = renderHook(() => useRideCopyKeep('velo', RIDE), { wrapper })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.losses).toEqual({ routes: 1, leaders: 1 })
  })

  it('keeps a captain found in the directory, and one it could not check', async () => {
    state.routes = [{ slug: 'monts' }, { slug: 'plaine' }]
    state.members = [{ user: { id: 'u1' } }]
    const found = renderHook(() => useRideCopyKeep('velo', RIDE), { wrapper })
    await waitFor(() => expect(found.result.current.loading).toBe(false))
    expect(found.result.current.losses).toEqual({ routes: 0, leaders: 0 })

    state.members = []
    state.fail = true
    const failed = renderHook(() => useRideCopyKeep('velo', RIDE), { wrapper })
    await waitFor(() => expect(failed.result.current.keep).toBeDefined())
    expect(failed.result.current.losses?.leaders).toBe(0)
  })
})

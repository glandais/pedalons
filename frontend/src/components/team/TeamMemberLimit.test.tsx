import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup, renderHook, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MantineProvider } from '@mantine/core'
import type { ReactNode } from 'react'
import { ApiClientError } from '@/lib/apiError'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: { count?: number }) =>
      options?.count !== undefined ? `${key}:${options.count}` : key,
    i18n: { language: 'fr' },
  }),
}))

const mutations = vi.hoisted(() => ({
  join: vi.fn(),
  accept: vi.fn(),
}))
vi.mock('@/api/endpoints/team-members/team-members', () => ({
  useJoinTeam: () => ({ mutate: mutations.join, isPending: false }),
  getGetMembersQueryKey: (slug: string) => ['members', slug],
}))
vi.mock('@/api/endpoints/invitations/invitations', () => ({
  useAcceptMyInvitation: () => ({ mutate: mutations.accept, isPending: false }),
  getListMyInvitationsQueryKey: () => ['my-invitations'],
}))
vi.mock('@/api/endpoints/teams/teams', () => ({
  getGetTeamQueryKey: (slug: string) => ['team', slug],
  getListTeamsQueryKey: () => ['teams'],
}))
vi.mock('./teamSwitcherData', () => ({ invalidateTeamSwitcher: vi.fn() }))
vi.mock('@/lib/teamDashboardCache', () => ({ invalidateTeamDashboard: vi.fn() }))

import { TeamFullNotice, TeamMemberCounter } from './TeamMemberLimit'
import { isInvitationBlocked, isTeamFull } from './memberLimitRules'
import { useJoinTeamAction } from './useJoinTeamAction'
import { useAcceptPendingInvitation } from './useAcceptPendingInvitation'

afterEach(cleanup)

const limitError = () =>
  new ApiClientError(409, {
    code: 'TEAM_MEMBER_LIMIT_REACHED',
    message: 'full',
  } as ConstructorParameters<typeof ApiClientError>[1])

describe('isInvitationBlocked', () => {
  it('counts the pending invitations, which isTeamFull does not', () => {
    const team = { memberCount: 20, memberLimit: 25 }
    expect(isTeamFull(team)).toBe(false)
    expect(isInvitationBlocked(team, 4)).toBe(false)
    expect(isInvitationBlocked(team, 5)).toBe(true)
  })

  it('never blocks a team without limit', () => {
    expect(isInvitationBlocked({ memberCount: 500, memberLimit: undefined }, 10)).toBe(false)
  })
})

describe('TeamMemberCounter', () => {
  it('shows the pending invitations with a plural count', () => {
    render(<TeamMemberCounter current={20} limit={25} pendingInvitations={5} />)
    expect(screen.getByText('teams.memberLimit.counterWithInvitations:5')).toBeInTheDocument()
  })

  it('stays readable over the limit', () => {
    render(<TeamMemberCounter current={30} limit={25} />)
    expect(screen.getByText('teams.memberLimit.counter')).toBeInTheDocument()
  })
})

describe('TeamFullNotice', () => {
  const renderNotice = (node: ReactNode) =>
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter>{node}</MemoryRouter>
        </QueryClientProvider>
      </MantineProvider>
    )

  it('says the team exceeds the limit when current > limit', () => {
    renderNotice(<TeamFullNotice limit={25} current={30} canContact />)
    expect(screen.getByText(/teams\.memberLimit\.exceeded/)).toBeInTheDocument()
  })

  it('says invitations fill the team when they do', () => {
    renderNotice(<TeamFullNotice limit={25} current={20} pendingInvitations={5} canContact />)
    expect(screen.getByText(/teams\.memberLimit\.fullWithInvitations/)).toBeInTheDocument()
  })

  it('keeps the plain message at the cap', () => {
    renderNotice(<TeamFullNotice limit={25} current={25} canContact />)
    expect(screen.getByText(/teams\.memberLimit\.full\b/)).toBeInTheDocument()
  })
})

describe('a 409 on the member limit rereads the team', () => {
  const wrapper = (client: QueryClient) =>
    function Wrapper({ children }: { children: ReactNode }) {
      return (
        <QueryClientProvider client={client}>
          <MemoryRouter>{children}</MemoryRouter>
        </QueryClientProvider>
      )
    }

  it('on « Rejoindre »', () => {
    const client = new QueryClient()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useJoinTeamAction('vc'), { wrapper: wrapper(client) })
    act(() => result.current.join())
    const options = mutations.join.mock.calls[0][1]
    options.onError(new Error('other'))
    expect(spy).not.toHaveBeenCalled()
    options.onError(limitError())
    expect(spy).toHaveBeenCalledWith({ queryKey: ['team', 'vc'] })
    expect(spy).toHaveBeenCalledWith({ queryKey: ['teams'] })
  })

  it('on the acceptance of a pending invitation', () => {
    const client = new QueryClient()
    const spy = vi.spyOn(client, 'invalidateQueries')
    const { result } = renderHook(() => useAcceptPendingInvitation(), {
      wrapper: wrapper(client),
    })
    act(() =>
      result.current.acceptInvitation({
        id: 'i1',
        team: { slug: 'vc', name: 'VC' },
      } as Parameters<typeof result.current.acceptInvitation>[0])
    )
    const options = mutations.accept.mock.calls[0][1]
    options.onError(limitError())
    expect(spy).toHaveBeenCalledWith({ queryKey: ['team', 'vc'] })
  })
})

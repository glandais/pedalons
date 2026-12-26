import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { TeamDetailDto, UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }) }
})
vi.mock('i18next', async () => {
  const { frenchT } = await import('@/test/frenchT')
  return { default: { t: frenchT } }
})

const state = vi.hoisted(() => ({
  team: undefined as unknown,
  pending: 0,
  joinRequestReads: 0,
  getMembers: vi.fn(),
  notify: vi.fn(),
}))
vi.mock('@mantine/notifications', () => ({ notifications: { show: state.notify } }))

vi.mock('@/api/endpoints/teams/teams', () => ({
  useGetTeam: () => ({ data: state.team, isLoading: false }),
  getGetTeamQueryKey: (slug: string) => ['team', slug],
}))
vi.mock('@/api/endpoints/team-invitations/team-invitations', () => ({
  useInvite: () => ({ mutate: vi.fn(), isPending: false }),
  useListInvitations: () => ({ data: { total: state.pending } }),
  getListInvitationsQueryKey: (slug: string) => ['invitations', slug],
}))
vi.mock('@/api/endpoints/team-join-requests/team-join-requests', () => ({
  useListJoinRequests: () => {
    state.joinRequestReads += 1
    return { data: { requests: [], total: 0 }, isError: false, refetch: vi.fn() }
  },
  useAcceptJoinRequest: () => ({ mutate: vi.fn(), isPending: false }),
  useDeclineJoinRequest: () => ({ mutate: vi.fn(), isPending: false }),
  getListJoinRequestsQueryKey: (slug: string) => ['join-requests', slug],
}))
vi.mock('../../components/team/TeamInviteLinkModal', () => ({ TeamInviteLinkModal: () => null }))
vi.mock('@/api/endpoints/team-members/team-members', () => ({
  getMembers: state.getMembers,
  useUpdateMemberRole: () => ({ mutate: vi.fn(), isPending: false }),
  useRemoveMember: () => ({ mutate: vi.fn(), isPending: false }),
  getGetMembersQueryKey: (slug: string) => ['members', slug],
  getGetMembersPushReachQueryKey: (slug: string) => ['push-reach', slug],
}))
vi.mock('../../components/team/MembersPushReach', () => ({ MembersPushReach: () => null }))
vi.mock('./teamMembersData', () => ({
  joinRequestsParams: { size: 50 },
  useTeamMembersData: () => ({
    filters: { page: 0, size: 20 },
    setFilters: vi.fn(),
    members: {
      data: { members: [], total: 0 },
      isLoading: false,
      isError: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    },
    totalPages: 0,
  }),
}))
vi.mock('../../hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'me' } }) }))
vi.mock('../../hooks/useCanonicalPath', () => ({ useCanonicalPath: () => {} }))
vi.mock('../../components/team/TeamAdminLayout', () => ({
  TeamAdminLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('../../components/team/TeamInvitationList', () => ({ TeamInvitationList: () => null }))

import { TeamMembersPage } from './TeamMembersPage'

const team = (over: Record<string, unknown> = {}) =>
  ({
    slug: 'club',
    name: 'Les Vélos',
    role: 'ADMIN',
    memberCount: 24,
    memberLimit: 25,
    ...over,
  }) as unknown as TeamDetailDto

function renderPage(t: TeamDetailDto, pending = 0, entry = '/club') {
  state.team = t
  state.pending = pending
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MantineProvider>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/:teamSlug" element={<TeamMembersPage />} />
          </Routes>
        </MemoryRouter>
      </MantineProvider>
    </QueryClientProvider>
  )
}

const inviteButton = () => screen.getByRole('button', { name: 'Inviter par e-mail' })

/** The members page of a free team: the counter, and the invitation closed at the cap (docs/LEDGER_*.md BILL-10, WEB-228). */
describe('TeamMembersPage member limit', () => {
  beforeEach(() => useAuthStore.setState({ user: null }))
  afterEach(cleanup)

  it('shows the counter and keeps « Inviter par e-mail » open with room left', () => {
    renderPage(team({ memberCount: 20 }))
    expect(screen.getByText('20 / 25 membres')).toBeInTheDocument()
    expect(inviteButton()).not.toBeDisabled()
    expect(screen.queryByText(/Équipe complète/)).toBeNull()
  })

  it('counts the pending invitations beside the members', () => {
    renderPage(team({ memberCount: 20 }), 3)
    expect(screen.getByText('20 / 25 membres, 3 invitations en cours')).toBeInTheDocument()
    expect(inviteButton()).not.toBeDisabled()
  })

  it('disables the invitation and says why when the members fill the team', () => {
    renderPage(team({ memberCount: 25 }))
    expect(screen.getByText('25 / 25 membres')).toBeInTheDocument()
    expect(inviteButton()).toBeDisabled()
    expect(screen.getByText(/Équipe complète : 25 membres/)).toBeInTheDocument()
  })

  it('disables it too when members and pending invitations reach the cap', () => {
    renderPage(team({ memberCount: 22 }), 3)
    expect(inviteButton()).toBeDisabled()
    expect(
      screen.getByText(/les membres et les invitations en cours atteignent 25/)
    ).toBeInTheDocument()
  })

  it('opens no invitation dialog from a link when the team is full', () => {
    renderPage(team({ memberCount: 25 }), 0, '/club?invite=1')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('opens the dialog from a link when there is room', () => {
    renderPage(team({ memberCount: 20 }), 0, '/club?invite=1')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('opens the dialog on click with room left', async () => {
    renderPage(team({ memberCount: 20 }))
    fireEvent.click(inviteButton())
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
  })

  it('shows no counter and no limit on an unlocked team', () => {
    renderPage(team({ memberCount: 400, memberLimit: null }))
    expect(screen.queryByText(/membres$/)).toBeNull()
    expect(inviteButton()).not.toBeDisabled()
  })

  it('keeps the invitation link open on a full team: the cap applies on joining (API-340)', () => {
    renderPage(team({ memberCount: 25 }))
    expect(screen.getByRole('button', { name: "Lien d'invitation" })).not.toBeDisabled()
  })

  it('exempts a platform admin from the cap', () => {
    useAuthStore.setState({
      user: { id: 'me', platformRole: 'PLATFORM_ADMIN' } as unknown as UserDto,
    })
    renderPage(team({ memberCount: 25 }))
    expect(inviteButton()).not.toBeDisabled()
    expect(screen.queryByText(/Équipe complète/)).toBeNull()
  })
})

/** The requests to join carry names: only an administrator's page asks for them (API-341). */
describe('TeamMembersPage join requests', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null })
    state.joinRequestReads = 0
  })
  afterEach(cleanup)

  it('asks for them for an administrator', () => {
    renderPage(team())
    expect(state.joinRequestReads).toBeGreaterThan(0)
  })

  it.each(['ORGANIZER', 'MEMBER'])('asks for none for the %s role', (role) => {
    renderPage(team({ role }))
    expect(state.joinRequestReads).toBe(0)
  })
})

/** « Exporter » (API-342): the administrator's, one file per export, one message on failure. */
describe('TeamMembersPage export', () => {
  const createObjectURL = vi.fn(() => 'blob:members')
  const button = () => screen.getByRole('button', { name: 'Exporter la liste des membres (CSV)' })
  const roster = {
    members: [{ id: 'm1', user: { id: 'u1', displayName: 'Alice' }, role: 'ADMIN' }],
    total: 1,
  }

  beforeEach(() => {
    useAuthStore.setState({ user: null })
    state.getMembers.mockReset()
    state.notify.mockReset()
    createObjectURL.mockClear()
    URL.createObjectURL = createObjectURL
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  })
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('downloads one file on a double click', async () => {
    state.getMembers.mockImplementation(async (_slug, params) =>
      params.page === 0 ? roster : { members: [], total: 1 }
    )
    renderPage(team({ timezone: 'Europe/Paris' }))
    fireEvent.click(button())
    fireEvent.click(button())

    await waitFor(() => expect(state.notify).toHaveBeenCalled())
    expect(state.notify).toHaveBeenCalledExactlyOnceWith({
      message: '1 membre exporté',
      color: 'green',
    })
    expect(createObjectURL).toHaveBeenCalledOnce()
    expect(state.getMembers).toHaveBeenCalledTimes(2)
  })

  it('says once that it failed, and makes no file', async () => {
    state.getMembers.mockResolvedValueOnce(roster).mockRejectedValueOnce(new Error('page 2 lost'))
    renderPage(team({ timezone: 'Europe/Paris' }))
    fireEvent.click(button())

    await waitFor(() => expect(state.notify).toHaveBeenCalled())
    expect(state.notify).toHaveBeenCalledExactlyOnceWith({
      message: "L'export n'a pas pu être fait. Réessayez.",
      color: 'red',
    })
    expect(createObjectURL).not.toHaveBeenCalled()
    expect(button()).not.toBeDisabled()
  })

  it.each([
    ['answers', true],
    ['fails', false],
  ])('says and saves nothing when the page is left before the list %s', async (_, answers) => {
    let settle!: () => void
    const pending = new Promise((resolve, reject) => {
      settle = () => (answers ? resolve(roster) : reject(new Error('canceled')))
    })
    state.getMembers.mockReturnValueOnce(pending).mockResolvedValue({ members: [], total: 1 })
    renderPage(team({ timezone: 'Europe/Paris' }))
    fireEvent.click(button())
    const signal = state.getMembers.mock.calls[0][3] as AbortSignal
    expect(signal.aborted).toBe(false)

    cleanup()
    expect(signal.aborted).toBe(true)
    settle()
    // Every continuation of the export has run by the next task.
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(createObjectURL).not.toHaveBeenCalled()
    expect(state.notify).not.toHaveBeenCalled()
  })

  it('is offered to a platform admin', () => {
    useAuthStore.setState({
      user: { id: 'me', platformRole: 'PLATFORM_ADMIN' } as unknown as UserDto,
    })
    renderPage(team({ role: null }))
    expect(button()).toBeInTheDocument()
  })

  it.each(['ORGANIZER', 'MEMBER'])('is not there for the %s role', (role) => {
    renderPage(team({ role }))
    expect(screen.queryByRole('button', { name: /Exporter/ })).toBeNull()
  })
})

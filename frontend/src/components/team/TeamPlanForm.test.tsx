import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { act, render, screen, cleanup, fireEvent } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { TeamTier } from '@/api/dto'
import type { TeamDetailDto, UserDto } from '@/api/dto'
import { useAuthStore } from '@/store/authStore'

vi.mock('react-i18next', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))

const state = vi.hoisted(() => ({
  adminMutate: vi.fn(),
  adminTeam: undefined as { tierNote?: string } | undefined,
  updateTeam: vi.fn(),
  team: undefined as unknown,
}))

vi.mock('@/api/endpoints/teams/teams', () => ({
  updateTeam: state.updateTeam,
  getGetTeamQueryKey: (slug: string) => ['team', slug],
}))
vi.mock('@/api/endpoints/admin-teams/admin-teams', () => ({
  useAdminUpdateTeamAttributes: () => ({ mutate: state.adminMutate, isPending: false }),
  useAdminGetTeam: () => ({ data: state.adminTeam }),
  getAdminGetTeamQueryKey: (teamId: string) => ['admin-team', teamId],
  getAdminListTeamsQueryKey: () => ['admin-teams'],
}))
vi.mock('@/lib/teamDashboardCache', () => ({ invalidateTeamDashboard: vi.fn() }))
// The frame is not what is tested: it hands the team over.
vi.mock('./TeamSettingsFrame', () => ({
  TeamSettingsFrame: ({ children }: { children: (team: unknown) => React.ReactNode }) =>
    children(state.team),
}))

import { TeamSettingsPlanPage } from '@/pages/team/TeamSettingsPlanPage'

function renderPage() {
  state.team = {
    id: 't1',
    slug: 'velo-club',
    tier: TeamTier.FREE,
    memberCount: 24,
    memberLimit: 25,
  } as TeamDetailDto
  const router = createMemoryRouter(
    [
      { path: '/', element: <TeamSettingsPlanPage /> },
      { path: '*', element: <p>sommaire</p> },
    ],
    { initialEntries: ['/'] }
  )
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </MantineProvider>
  )
}

beforeEach(() => {
  state.adminMutate.mockReset()
  state.updateTeam.mockReset()
  state.adminTeam = { tierNote: 'club pilote' }
})

afterEach(() => {
  cleanup()
  useAuthStore.setState({ isAuthenticated: false, user: null, accessToken: null })
})

function signInPlatformAdmin() {
  useAuthStore.setState({
    isInitialized: true,
    isAuthenticated: true,
    accessToken: 'at',
    user: {
      id: 'u1',
      displayName: 'Root',
      email: 'root@example.com',
      platformRole: 'PLATFORM_ADMIN',
    } as UserDto,
  })
}

const save = () => fireEvent.click(screen.getByRole('button', { name: 'actions.save' }))

function pickTier(tier: TeamTier) {
  fireEvent.click(screen.getByTestId('team-tier'))
  fireEvent.click(screen.getByRole('option', { name: `teams.tier.${tier}`, hidden: true }))
}

describe('the plan page (docs/LEDGER_*.md BILL-10)', () => {
  it('leaves for the index only through the per-call callback (WEB-414)', async () => {
    signInPlatformAdmin()
    renderPage()
    pickTier(TeamTier.UNLOCKED)
    save()

    // Given to `mutate`, so react-query drops it once the page is gone.
    expect(screen.queryByText('sommaire')).toBeNull()
    await act(async () => state.adminMutate.mock.calls[0]![1].onSuccess())
    expect(screen.getByText('sommaire')).toBeInTheDocument()
  })

  it('sends no attributes when neither the tier nor the note was touched (WEB-225)', () => {
    signInPlatformAdmin()
    // Read FREE at mount: another session may have unlocked the team since. Re-sending FREE
    // would downgrade it.
    renderPage()

    const note = screen.getByTestId('team-tier-note') as HTMLTextAreaElement
    expect(note.value).toBe('club pilote')
    save()

    expect(state.adminMutate).not.toHaveBeenCalled()
    expect(state.updateTeam).not.toHaveBeenCalled()
  })

  it('sends the tier once changed, and leaves the note out when it was not touched', () => {
    signInPlatformAdmin()
    renderPage()

    pickTier(TeamTier.UNLOCKED)
    save()

    expect(state.adminMutate).toHaveBeenCalledTimes(1)
    const data = state.adminMutate.mock.calls[0]![0].data
    expect(data.tier).toBe(TeamTier.UNLOCKED)
    expect('tierNote' in data).toBe(false)
    expect(state.updateTeam).not.toHaveBeenCalled()
  })

  it('sends the note once edited, blank included so the backend clears it', () => {
    signInPlatformAdmin()
    renderPage()

    fireEvent.change(screen.getByTestId('team-tier-note'), { target: { value: '' } })
    save()

    const data = state.adminMutate.mock.calls[0]![0].data
    expect('tier' in data).toBe(false)
    expect(data.tierNote).toBe('')
    expect(state.updateTeam).not.toHaveBeenCalled()
  })

  it('leaves the platform admin the selector, without the summary (WEB-414)', () => {
    signInPlatformAdmin()
    renderPage()

    expect(screen.getByTestId('team-tier')).toBeEnabled()
    expect(screen.getByText('teams.settings.platformAdmin.title')).toBeInTheDocument()
    expect(screen.queryByTestId('team-plan')).toBeNull()
  })

  it('tells a team admin the plan, with no greyed field, platform section nor save (WEB-414)', () => {
    renderPage()

    expect(screen.getByTestId('team-plan')).toBeInTheDocument()
    expect(screen.queryByTestId('team-tier')).toBeNull()
    expect(screen.queryByTestId('team-tier-note')).toBeNull()
    expect(screen.queryByText('teams.settings.platformAdmin.title')).toBeNull()
    expect(screen.queryByRole('button', { name: 'actions.save' })).toBeNull()
    expect(state.adminMutate).not.toHaveBeenCalled()
  })
})

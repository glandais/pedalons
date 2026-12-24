import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { useMemoryStorage } from '@/test/memoryStorage'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: object) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: 'fr' },
  }),
}))
const auth = vi.hoisted(() => ({ isAuthenticated: true }))
vi.mock('@/store/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) =>
    select({ isAuthenticated: auth.isAuthenticated, logout: vi.fn() }),
}))

const preview = vi.fn()
const join = vi.fn()
vi.mock('@/api/endpoints/invitations/invitations', () => ({
  previewInviteLink: (...args: unknown[]) => preview(...args),
  joinByInviteLink: (...args: unknown[]) => join(...args),
}))

import { JoinByLinkPage } from './JoinByLinkPage'
import { getGetTeamQueryKey, getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import { ApiClientError } from '@/lib/apiError'

const TOKEN = 'a'.repeat(43)

function renderPage(entry = `/join?token=${TOKEN}`, client = new QueryClient()) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={[entry]}>
          <Routes>
            <Route path="/join" element={<JoinByLinkPage />} />
            <Route path="*" element={<p>team page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

const refusal = (code: string, errorDetails?: Record<string, unknown>) =>
  new ApiClientError(400, { code, errorDetails } as never)

const joinButton = () => screen.findByRole('button', { name: 'invitations.accept.join' })

describe('JoinByLinkPage (API-340)', () => {
  let restore: () => void
  beforeEach(() => {
    restore = useMemoryStorage()
    auth.isAuthenticated = true
    preview.mockReset().mockResolvedValue({ teamName: 'VC Craponne' })
    join.mockReset()
  })
  afterEach(() => {
    cleanup()
    restore()
  })

  it('signed out: names the team, offers to sign in, keeps the link, joins nothing', async () => {
    auth.isAuthenticated = false
    renderPage()
    await screen.findByRole('link', { name: 'invitations.link.signIn' })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('VC Craponne')
    // Without a click: the header's sign-in button leads to the sign-up as well.
    expect(localStorage.getItem('pendingTeamJoinLink')).toContain(TOKEN)
    expect(join).not.toHaveBeenCalled()
  })

  it('signed in: joins on the click only, once, then invalidates the teams and leaves', async () => {
    join.mockResolvedValue({ team: { slug: 'vc-craponne' } })
    const client = new QueryClient()
    client.setQueryData(getListTeamsQueryKey(), { teams: [], total: 0, page: 0, size: 20 })
    // The public team's page, read before joining.
    client.setQueryData(getGetTeamQueryKey('vc-craponne'), { slug: 'vc-craponne' } as never)
    localStorage.setItem('pendingTeamJoinLink', JSON.stringify({ token: TOKEN, savedAt: 1 }))
    renderPage(undefined, client)

    const button = await joinButton()
    expect(join).not.toHaveBeenCalled()
    fireEvent.click(button)

    await screen.findByText('team page')
    expect(join).toHaveBeenCalledExactlyOnceWith({ token: TOKEN }, { skipErrorToast: true })
    expect(client.getQueryState(getListTeamsQueryKey())?.isInvalidated).toBe(true)
    expect(client.getQueryState(getGetTeamQueryKey('vc-craponne'))?.isInvalidated).toBe(true)
    expect(localStorage.getItem('pendingTeamJoinLink')).toBeNull()
  })

  it('already a member: leads to the team, with no join button', async () => {
    preview.mockResolvedValue({ teamName: 'VC Craponne', teamSlug: 'vc-craponne' })
    renderPage()
    await screen.findByRole('link', { name: 'invitations.accept.goToTeam' })
    expect(screen.queryByRole('button', { name: 'invitations.accept.join' })).toBeNull()
  })

  it('an unusable link says nothing of a team', async () => {
    preview.mockRejectedValue(refusal('TEAM_INVITE_INVALID'))
    renderPage()
    await screen.findByText('invitations.link.unavailableTitle')
    expect(screen.queryByText(/VC Craponne/)).toBeNull()
    expect(localStorage.getItem('pendingTeamJoinLink')).toBeNull()
  })

  it('no token: the same card, and no request', () => {
    renderPage('/join')
    expect(screen.getByText('invitations.link.unavailableTitle')).toBeTruthy()
    expect(preview).not.toHaveBeenCalled()
  })

  it('a full team gives the card with the limit', async () => {
    join.mockRejectedValue(refusal('TEAM_MEMBER_LIMIT_REACHED', { limit: 25, current: 25 }))
    renderPage()
    fireEvent.click(await joinButton())
    await screen.findByText('invitations.accept.teamFullTitle')
    expect(screen.getByText(/invitations\.link\.teamFullBody .*25/)).toBeTruthy()
  })

  it('any other failure offers a retry, never « unavailable »', async () => {
    preview.mockRejectedValueOnce(new Error('network'))
    renderPage()
    const retry = await screen.findByRole('button', { name: 'generic.retry' })
    expect(screen.queryByText('invitations.link.unavailableTitle')).toBeNull()
    fireEvent.click(retry)
    await waitFor(async () => expect(await joinButton()).toBeTruthy())
  })
})

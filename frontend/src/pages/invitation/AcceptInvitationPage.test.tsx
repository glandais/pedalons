import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

vi.mock('@/lib/prefetch', () => ({ prefetchUrl: vi.fn() }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    // The options shown next to the key, so a test sees what is interpolated.
    t: (key: string, options?: object) =>
      options && Object.keys(options).length ? `${key} ${JSON.stringify(options)}` : key,
    i18n: { language: 'fr' },
  }),
}))
vi.mock('@/store/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) =>
    select({ isAuthenticated: true, logout: vi.fn() }),
}))

const accept = vi.fn()
vi.mock('@/api/endpoints/invitations/invitations', () => ({
  preview: () =>
    Promise.resolve({
      teamSlug: 'vc-craponne',
      teamName: 'VC Craponne',
      inviterName: 'Camille',
      role: 'MEMBER',
      maskedEmail: 'c***@example.org',
      redeemable: true,
    }),
  accept: (...args: unknown[]) => accept(...args),
}))

import { AcceptInvitationPage } from './AcceptInvitationPage'
import { getListTeamsQueryKey } from '@/api/endpoints/teams/teams'
import { MY_TEAMS_PARAMS } from '@/pages/home/homeFeedData'
import { ApiClientError } from '@/lib/apiError'

function renderPage(client = new QueryClient()) {
  return render(
    <MantineProvider>
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/invitation?token=abc']}>
          <Routes>
            <Route path="/invitation" element={<AcceptInvitationPage />} />
            <Route path="*" element={<p>team page</p>} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </MantineProvider>
  )
}

afterEach(() => {
  cleanup()
  accept.mockReset()
})

describe('AcceptInvitationPage', () => {
  it('invalidates the teams listings on accepting: the team switcher shows the new team (WEB-111)', async () => {
    accept.mockResolvedValue({})
    const client = new QueryClient()
    // The « my teams » listing the home and the team switcher share, cached before joining.
    client.setQueryData(getListTeamsQueryKey(MY_TEAMS_PARAMS), {
      teams: [],
      total: 0,
      page: 0,
      size: 20,
    })

    renderPage(client)

    fireEvent.click(await screen.findByRole('button', { name: 'invitations.accept.join' }))
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy()

    await waitFor(() =>
      expect(accept).toHaveBeenCalledWith({ token: 'abc' }, { skipErrorToast: true })
    )
    await waitFor(() =>
      expect(client.getQueryState(getListTeamsQueryKey(MY_TEAMS_PARAMS))?.isInvalidated).toBe(true)
    )
  })

  it('says the team is full, with its limit and no toast, when the cap refuses the acceptance (WEB-223)', async () => {
    accept.mockRejectedValue(
      new ApiClientError(409, {
        code: 'TEAM_MEMBER_LIMIT_REACHED',
        errorDetails: { type: 'TEAM_MEMBER_LIMIT_REACHED', limit: 25, current: 25 },
      })
    )
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'invitations.accept.join' }))

    expect(await screen.findByText('invitations.accept.teamFullTitle')).toBeTruthy()
    expect(
      screen.getByText('invitations.accept.teamFullBody {"team":"VC Craponne","limit":25}')
    ).toBeTruthy()
    // Still valid: not the « unavailable invitation » card.
    expect(screen.queryByText('invitations.accept.unavailableTitle')).toBeNull()
    // The page renders the refusal itself: the mutator's toast stays quiet.
    expect(accept).toHaveBeenCalledWith({ token: 'abc' }, { skipErrorToast: true })
  })
})

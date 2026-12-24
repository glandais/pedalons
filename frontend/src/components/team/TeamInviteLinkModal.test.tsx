import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'fr' } }),
}))
vi.mock('i18next', () => ({ default: { t: (key: string) => key } }))
vi.mock('@/utils/dateFormat', () => ({
  useFormattedDate: () => ({ formatDate: (date: string) => date }),
}))

const api = vi.hoisted(() => ({ get: vi.fn(), create: vi.fn(), revoke: vi.fn() }))
vi.mock('@/api/endpoints/team-invitations/team-invitations', async () => {
  const { useQuery, useMutation } = await import('@tanstack/react-query')
  return {
    getGetInviteLinkQueryKey: (slug: string) => ['inviteLink', slug],
    useGetInviteLink: (slug: string, options: { query: { enabled: boolean } }) =>
      useQuery({
        queryKey: ['inviteLink', slug],
        queryFn: () => api.get(slug),
        enabled: options.query.enabled,
      }),
    useCreateInviteLink: () => useMutation({ mutationFn: async (v: unknown) => api.create(v) }),
    useRevokeInviteLink: () => useMutation({ mutationFn: async (v: unknown) => api.revoke(v) }),
  }
})

import { TeamInviteLinkModal } from './TeamInviteLinkModal'

const URL = 'https://example.org/join?token=abc'
const LIVE = { active: true, url: URL, expiresAt: '2027-01-23T12:00:00Z' }

function renderModal(opened = true) {
  render(
    <MantineProvider>
      <QueryClientProvider client={new QueryClient()}>
        <TeamInviteLinkModal teamSlug="club" opened={opened} onClose={vi.fn()} />
      </QueryClientProvider>
    </MantineProvider>
  )
}

const button = (name: string) => screen.findByRole('button', { name })

describe('TeamInviteLinkModal (API-340)', () => {
  beforeEach(() => {
    api.get.mockReset().mockResolvedValue({ active: false })
    api.create.mockReset().mockResolvedValue(LIVE)
    api.revoke.mockReset().mockResolvedValue(undefined)
  })
  afterEach(cleanup)

  it('asks for nothing while closed', () => {
    renderModal(false)
    expect(api.get).not.toHaveBeenCalled()
  })

  it('creates a link of 30 days, then shows it with its copy button', async () => {
    renderModal()
    const create = await button('teams.inviteLink.create')
    api.get.mockResolvedValue(LIVE)
    fireEvent.click(create)
    await screen.findByDisplayValue(URL)
    expect(api.create).toHaveBeenCalledWith({ teamSlug: 'club', data: { validityDays: 30 } })
    expect(await button('teams.inviteLink.copy')).toBeTruthy()
  })

  it.each([
    ['teams.inviteLink.renew', api.create],
    ['teams.inviteLink.revoke', api.revoke],
  ])('« %s » waits for its confirmation', async (name, call) => {
    api.get.mockResolvedValue(LIVE)
    renderModal()
    fireEvent.click(await button(name))
    await screen.findByText(`${name}Confirm`)
    expect(call).not.toHaveBeenCalled()
    const buttons = screen.getAllByRole('button', { name, hidden: true })
    fireEvent.click(buttons[buttons.length - 1])
    await waitFor(() => expect(call).toHaveBeenCalledOnce())
  })
})

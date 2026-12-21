import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MantineProvider } from '@mantine/core'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

vi.mock('react-i18next', async (importOriginal) => {
  const { frenchT } = await import('@/test/frenchT')
  return {
    ...(await importOriginal<typeof import('react-i18next')>()),
    useTranslation: () => ({ t: frenchT, i18n: { language: 'fr' } }),
  }
})
vi.mock('@mantine/notifications', () => ({ notifications: { show: vi.fn() } }))
vi.mock('@/api/endpoints/team-invitations/team-invitations', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useListInvitations: () => ({
    data: {
      invitations: [
        {
          id: 'i1',
          email: 'lea@example.test',
          role: 'MEMBER',
          status: 'PENDING',
          invitedBy: { displayName: 'Max' },
          expiresAt: '2030-01-01T00:00:00Z',
        },
      ],
    },
  }),
  useRevoke: () => ({ mutate: vi.fn(), isPending: false }),
  useInvite: () => ({ mutate: vi.fn(), isPending: false }),
}))

import { TeamInvitationList } from './TeamInvitationList'

afterEach(cleanup)

describe('TeamInvitationList revoke dialog (WEB-374, MOB-206)', () => {
  it('names what the closing button keeps instead of a second « Annuler »', async () => {
    render(
      <MantineProvider>
        <QueryClientProvider client={new QueryClient()}>
          <TeamInvitationList teamSlug="club" />
        </QueryClientProvider>
      </MantineProvider>
    )
    fireEvent.click(screen.getByRole('button', { name: "Annuler l'invitation" }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog.textContent).toContain("Garder l'invitation")
    expect(screen.queryByRole('button', { name: 'Annuler' })).toBeNull()
  })
})

import type { JoinRequestListResponse, TeamInvitationListResponse } from '../../src/api/dto'
import { apiDelete, apiGet, apiPost, type AuthResponse } from '../support/api'
import { hydrated, toasts } from '../support/ui'
import { test } from './capture'

/** Reserved by RFC 2606: no such address can belong to anyone. */
const INVITEE = 'manon.leroy@example.com'

/** The captures of « Inviter des membres » (content/invite-members.*.md). */
test('invite-members', async ({ page, language, club, label, signInAs, shot, openInTeam }) => {
  const admin = await signInAs('julien')
  await cancelInvitations(admin, club.team)

  await openInTeam('/admin/membres')
  const invite = page.getByRole('button', { name: label('teams.invitations.invite') })
  await hydrated(invite)
  await invite.click()
  const dialog = page.getByRole('dialog', { name: label('teams.invitations.invite') })
  await dialog.getByRole('textbox', { name: label('teams.invitations.email') }).fill(INVITEE)
  const send = dialog.getByRole('button', { name: label('teams.invitations.send') })
  await shot('invite-members-form', { region: dialog, highlight: send, isolate: true, padding: 16 })

  await send.click()
  await dialog.waitFor({ state: 'hidden' })
  const row = page.getByRole('row').filter({ hasText: INVITEE })
  await row.waitFor()
  // The « invitation sent » toast would cover the page.
  await toasts(page).getByRole('button').click()
  await toasts(page).waitFor({ state: 'detached' })
  await shot('invite-members-pending', {
    region: [
      page.getByRole('heading', { name: label('teams.invitations.pendingTitle') }),
      page.getByRole('table').filter({ has: row }),
    ],
    highlight: [
      row.getByRole('button', { name: label('teams.invitations.resend') }),
      row.getByRole('button', { name: label('teams.invitations.revoke') }),
    ],
  })
  await cancelInvitations(admin, club.team)

  await apiPost(admin, `/api/teams/${club.team}/invite-link`, { validityDays: 30 })
  await openInTeam('/admin/membres')
  const open = page.getByRole('button', { name: label('teams.inviteLink.open') })
  await hydrated(open)
  await open.click()
  const linkDialog = page.getByRole('dialog', { name: label('teams.inviteLink.open') })
  const copy = linkDialog.getByRole('button', { name: label('teams.inviteLink.copy') })
  await shot('invite-members-link', {
    region: linkDialog,
    highlight: copy,
    isolate: true,
    padding: 16,
  })
  await apiDelete(admin, `/api/teams/${club.team}/invite-link`)

  // The demo club is private and takes no request: one is answered in place of the server, for
  // this picture only. Dated from yesterday, so that it always reads the same.
  await page.route(`**/api/teams/${club.team}/join-requests?*`, (route) =>
    route.fulfill({
      json: {
        requests: [
          {
            id: '0h4a8xzk8jv80',
            user: { id: '0h4a8xzk8jv81', displayName: 'Manon Leroy' },
            message:
              language === 'fr'
                ? 'Je viens d’arriver à Annecy et je cherche un groupe pour le samedi.'
                : 'I have just moved to Annecy and I am looking for a Saturday group.',
            createdAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
          },
        ],
        total: 1,
        page: 0,
        size: 50,
      } satisfies JoinRequestListResponse,
    })
  )
  await openInTeam('/admin/membres')
  const request = page.getByTestId('join-request')
  await request.waitFor()
  await shot('invite-members-requests', {
    region: page.locator('section').filter({ has: request }),
    highlight: [
      request.getByRole('button', { name: label('teams.joinRequests.accept') }),
      request.getByRole('button', { name: label('teams.joinRequests.decline') }),
    ],
    padding: 16,
  })
})

async function cancelInvitations(admin: AuthResponse, team: string) {
  const path = `/api/teams/${team}/invitations`
  const { invitations } = await apiGet<TeamInvitationListResponse>(admin, path, {
    status: 'PENDING',
  })
  for (const { id } of invitations) await apiDelete(admin, `${path}/${id}`)
}

import type { TeamInvitationListResponse } from '../../src/api/dto'
import { apiDelete, apiGet, type AuthResponse } from '../support/api'
import { hydrated, toasts } from '../support/ui'
import { test } from './capture'

/** Reserved by RFC 2606: no such address can belong to anyone. */
const INVITEE = 'manon.leroy@example.com'

/** The captures of « Inviter des membres » (content/invite-members.*.md). */
test('invite-members', async ({ page, club, label, signInAs, shot, openInTeam }) => {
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
})

async function cancelInvitations(admin: AuthResponse, team: string) {
  const path = `/api/teams/${team}/invitations`
  const { invitations } = await apiGet<TeamInvitationListResponse>(admin, path, {
    status: 'PENDING',
  })
  for (const { id } of invitations) await apiDelete(admin, `${path}/${id}`)
}

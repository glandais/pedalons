import type { TeamInvitationDto } from '../../src/api/dto'
import { apiDelete, apiPost, loginWithPassword } from '../support/api'
import { demo, test } from './capture'

/** The captures of « Trouver et rejoindre une équipe » (content/join-team.*.md). */
test('join-team', async ({ page, club, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  const { email, password } = demo().accounts.sophie
  const sophie = await loginWithPassword(email, password)

  await page.goto(`/equipes?q=${club.openTeamSearch}&role=all&open=true`)
  const join = page.getByRole('button', { name: label('teams.detail.actions.join') })
  await join.first().waitFor()
  // The whole card of the team, not only its button.
  const teamCard = join
    .first()
    .locator(
      'xpath=ancestor::*[contains(@class, "mantine-Card-root") or contains(@class, "mantine-Paper-root")][1]'
    )
  await shot('join-team-list', {
    region: [
      page.getByRole('heading', { level: 1 }),
      page.getByRole('link', { name: label('list.create.team') }),
      teamCard,
    ],
    highlight: join.first(),
    padding: 16,
  })

  const invitations = `/api/teams/${club.openTeam}/invitations`
  const { id } = await apiPost<TeamInvitationDto>(sophie, invitations, {
    email: viewer.user.email,
    role: 'MEMBER',
  })
  try {
    await page.goto('/equipes')
    const accept = page.getByRole('button', { name: label('invitations.banner.accept') })
    await accept.waitFor()
    await shot('join-team-invitation', {
      region: page.getByRole('alert').filter({ has: accept }),
      highlight: accept,
    })
  } finally {
    await apiDelete(sophie, `${invitations}/${id}`)
  }
})

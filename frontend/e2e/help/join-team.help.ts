import type { TeamInvitationDto } from '../../src/api/dto'
import { apiDelete, apiPost, loginWithPassword } from '../support/api'
import { hydrated } from '../support/ui'
import { demo, test } from './capture'

/** The captures of « Trouver et rejoindre une équipe » (content/join-team.*.md). */
test('join-team', async ({ page, language, club, label, signInAs, shot }) => {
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

  // The seed has no visible team closed to free joining: the open club is read as one, for this
  // picture only, and nothing is sent.
  const teamRead = `**/api/teams/${club.openTeam}`
  await page.route(teamRead, async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, json: { ...(await response.json()), joinable: false } })
  })
  await page.goto(`/equipes/${club.openTeam}`)
  const ask = page.getByRole('button', { name: label('teams.joinRequest.open'), exact: true })
  await hydrated(ask)
  await ask.click()
  const dialog = page.getByRole('dialog', { name: label('teams.joinRequest.open') })
  await dialog
    .getByRole('textbox', { name: label('teams.joinRequest.messageLabel') })
    .fill(
      language === 'fr'
        ? 'Je roule le dimanche autour d’Annecy, à allure tranquille.'
        : 'I ride around Annecy on Sundays, at an easy pace.'
    )
  await shot('join-team-request', {
    region: dialog,
    highlight: dialog.getByRole('button', { name: label('teams.joinRequest.send') }),
    isolate: true,
    padding: 16,
  })
  await page.unroute(teamRead)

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

import { test } from './capture'

/** The capture of « Comprendre les offres » (content/plans.*.md). */
test('plans', async ({ page, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
  await openInTeam('/admin/membres')
  const title = page.getByRole('heading', { level: 2, name: label('teams.admin.tabs.members') })
  const invite = page.getByRole('button', { name: label('teams.invitations.invite') })
  await invite.waitFor()
  const count = page.getByText(/^\d+ \/ 25 /)
  await shot('plans-members', {
    region: [title, invite, page.getByText(label('teams.detail.members.you'), { exact: true })],
    highlight: count,
    // The label sits mid-row: a margin of half a row and a bit keeps the avatar whole.
    padding: { top: 26, right: 26, left: 26, bottom: 44 },
  })
})

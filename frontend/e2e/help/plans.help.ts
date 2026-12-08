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
    padding: 26,
  })
})

import type { PushReachDto } from '../../src/api/dto'
import { test } from './capture'

/** The captures of « Gérer les rôles » (content/manage-roles.*.md). */
test('manage-roles', async ({ page, club, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
  // The two pictures of the list come without the push figures, which would push it out of them.
  const reach = `**/api/teams/${club.team}/members/push-reach`
  await page.route(reach, (route) =>
    route.fulfill({ json: { available: false, total: 0 } satisfies PushReachDto })
  )
  await openInTeam('/admin/membres')
  const edit = page.getByRole('button', { name: new RegExp(label('actions.edit')) }).first()
  await edit.waitFor()
  const title = page.getByRole('heading', { level: 2, name: label('teams.admin.tabs.members') })
  // The first rows are enough: the last one shown is the administrator's own, without actions.
  const last = page.getByText(label('teams.detail.members.you'), { exact: true })
  const remove = page.getByRole('button', { name: label('teams.detail.members.remove') }).first()
  await shot('manage-roles-members', {
    region: [title, page.getByRole('button', { name: label('teams.invitations.invite') }), last],
    highlight: [edit, remove],
    // The label sits mid-row: a margin of half a row and a bit keeps the avatar whole.
    padding: { top: 26, right: 26, left: 26, bottom: 44 },
  })
  await edit.click()
  const save = page.getByRole('button', { name: label('actions.save'), exact: true })
  await save.waitFor()
  await shot('manage-roles-edit', {
    region: [title, page.getByRole('button', { name: label('teams.invitations.invite') }), last],
    highlight: save,
    // The label sits mid-row: a margin of half a row and a bit keeps the avatar whole.
    padding: { top: 26, right: 26, left: 26, bottom: 44 },
  })

  // The figures as production would answer them (answers.ts), on a page loaded again.
  await page.unroute(reach)
  await openInTeam('/admin/membres')
  const block = page.getByRole('region', {
    name: label('teams.reach.title', { reachable: '10', total: '14' }),
  })
  await shot('manage-roles-push-reach', {
    region: block,
    highlight: block.getByRole('button', { name: label('teams.reach.copyHelp') }),
  })
})

import { test } from './capture'

/** The captures of « Gérer les rôles » (content/manage-roles.*.md). */
test('manage-roles', async ({ page, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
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
})

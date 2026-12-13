import { test } from './capture'
import { demoPages } from './content'

/** The captures of « Gérer les lieux, les tags et les pages » (content/places-tags-pages.*.md). */
test('places-tags-pages', async ({ page, club, language, label, signInAs, shot, openInTeam }) => {
  const julien = await signInAs('julien')
  await demoPages(julien, club.team, language)
  const main = page.getByRole('main')
  const dialog = page.getByRole('dialog')
  const edit = main.getByRole('button', { name: label('actions.edit') })

  // A place's form over the list, as its pencil opens it.
  await openInTeam('/admin/lieux')
  const places = main.getByRole('heading', { level: 2 }).last()
  await edit.first().click()
  await dialog.waitFor()
  await shot('places-tags-pages-places', {
    region: [dialog, places, main.getByRole('button', { name: label('places.add') }), edit.last()],
    highlight: [dialog.getByRole('checkbox').first(), dialog.getByRole('checkbox').last()],
  })
  await page.keyboard.press('Escape')

  await openInTeam('/admin/tags')
  const tabs = main.getByRole('tablist')
  await tabs.waitFor()
  await edit.last().click()
  await dialog.waitFor()
  await shot('places-tags-pages-tags', {
    region: [dialog, tabs, edit.last()],
    highlight: tabs.getByRole('tab', { selected: true }),
  })
  await page.keyboard.press('Escape')

  await openInTeam('/admin/pages')
  const add = main.getByRole('link', { name: label('teams.pages.add') })
  await add.waitFor()
  await shot('places-tags-pages-pages', {
    region: [
      main.getByRole('heading', { level: 2 }).last(),
      add,
      main.getByRole('link', { name: label('actions.edit') }).last(),
    ],
    highlight: add,
    padding: 24,
  })
})

import { test } from './capture'

/** The captures of « Créer et régler une équipe » (content/create-team.*.md). */
test('create-team', async ({ page, language, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
  await page.goto('/equipes/nouvelle')
  const name = page.getByRole('textbox', { name: label('teams.create.form.name.label') })
  await name.fill(language === 'fr' ? 'Les Rouleurs du Semnoz' : 'Semnoz Riders')
  // The whole form does not fit in a picture: its one required field, down to the visibility.
  // The ring takes the whole field, its floating label too.
  const field = page.locator('.mantine-TextInput-root').filter({ has: name })
  await shot('create-team-form', {
    region: [
      page.getByRole('heading', { level: 1 }),
      name,
      page.getByRole('combobox', { name: label('teams.create.form.visibility.label') }),
    ],
    highlight: field,
  })

  await openInTeam('/admin/parametres')
  const main = page.getByRole('main')
  // A row's name is its label followed by where the subject stands.
  const row = (subject: 'identity' | 'visibility' | 'features' | 'delete') =>
    page.getByRole('link', { name: label(`teams.settings.subject.${subject}`) })
  const list = (subject: 'identity' | 'delete') =>
    main.getByRole('list').filter({ has: row(subject) })
  await main.getByRole('list').getByRole('link').first().waitFor()
  await shot('create-team-settings', {
    region: [list('identity'), list('delete')],
    highlight: [main.locator(row('visibility')), main.locator(row('features'))],
    padding: 12,
  })
})

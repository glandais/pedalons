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
  const visibility = page.getByText(label('teams.create.form.visibility.label'), { exact: true })
  await visibility.waitFor()
  // A checkbox with its hint, not only its label: the row is kept whole.
  const feature = (key: 'enablePosts' | 'enableAds') =>
    page
      .locator('.mantine-Checkbox-root')
      .filter({ hasText: label(`teams.create.form.${key}.label`) })
      .first()
  await shot('create-team-settings', {
    region: [
      visibility,
      page.getByRole('combobox', { name: label('teams.create.form.visibility.label') }),
      feature('enablePosts'),
      feature('enableAds'),
    ],
    highlight: [
      page.getByRole('combobox', { name: label('teams.create.form.visibility.label') }),
      feature('enableAds'),
    ],
    padding: 12,
  })
})

import { test } from './capture'
import { demoTemplate } from './content'

/** The captures of « Utiliser les modèles de sortie » (content/ride-templates.*.md). */
test('ride-templates', async ({ page, club, language, label, signInAs, shot, openInTeam }) => {
  // The form, from its name to its groups, is taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  const julien = await signInAs('julien')
  const template = await demoTemplate(julien, club.team, language)
  const main = page.getByRole('main')

  await openInTeam(`/admin/modeles-sortie/${template.slug}/modifier`)
  const next = main.getByRole('textbox', { name: label('rideTemplates.form.nextNumber.label') })
  await next.waitFor()
  // The number, then the groups: the first one is enough to show what each carries.
  const add = main.getByRole('button', { name: label('groups.add') })
  const firstGroup = main
    .locator('.mantine-Paper-root')
    .filter({ has: page.getByRole('button', { name: label('rides.create.form.groups.remove') }) })
    .first()
  await shot('ride-templates-form', {
    region: [
      main.getByText(label('rideTemplates.form.nextNumber.label'), { exact: true }),
      firstGroup,
    ],
    // The whole field: its ring must not cut the floating label.
    highlight: [
      main
        .locator('.mantine-NumberInput-root, .mantine-TextInput-root')
        .filter({
          has: page.getByRole('textbox', { name: label('rideTemplates.form.nextNumber.label') }),
        })
        .first(),
      add,
    ],
  })

  await page.setViewportSize({ width: 1120, height: 900 })
  await openInTeam('/sorties/nouvelle')
  const card = main.getByRole('radio', { name: new RegExp(template.name) })
  await card.waitFor()
  await shot('ride-templates-base', {
    region: [main.getByText(label('rides.base.question.base'), { exact: true }), card],
    highlight: card,
  })
})

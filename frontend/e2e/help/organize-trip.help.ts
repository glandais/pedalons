import { test } from './capture'

/** The captures of « Organiser un voyage » (content/organize-trip.*.md): the demo trip's form. */
test('organize-trip', async ({ page, club, label, signInAs, shot }) => {
  // The details tab, from the stage tabs to the status, is taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  await signInAs('julien')
  await page.goto(`/equipes/${club.team}/voyages/${club.trip}/modifier`)
  const main = page.getByRole('main')
  const tabs = main.getByRole('tablist')
  const status = main.getByRole('radiogroup', { name: label('form.status') })
  await status.waitFor()
  await shot('organize-trip-form', {
    region: [tabs, status],
    highlight: [
      tabs,
      main.getByRole('button', { name: label('startPlace') }),
      main.getByRole('radiogroup', { name: label('visibility.label') }),
      status,
    ],
  })

  await tabs.getByRole('tab').nth(1).click()
  const panel = main.getByRole('tabpanel')
  await panel.getByRole('textbox').first().waitFor()
  await shot('organize-trip-stage', {
    region: [tabs, panel],
    highlight: [
      panel.getByRole('button', { name: label('trips.create.form.stages.date.label') }),
      panel.getByText(label('trips.create.form.stages.route.label')).locator('..'),
    ],
  })
})

import { test } from './capture'

/** The captures of « Organiser un voyage » (content/organize-trip.*.md): the demo trip's sheet. */
test('organize-trip', async ({ page, club, label, signInAs, shot }) => {
  // From the title to the foot of the first stage, taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  await signInAs('julien')
  await page.goto(`/equipes/${club.team}/voyages/${club.trip}/modifier`)
  const main = page.getByRole('main')
  const title = main.getByRole('textbox', { name: label('trips.create.form.title.label') })
  await title.waitFor()
  const heading = main.getByRole('heading', { name: label('trips.sheet.when.title'), exact: true })
  const departure = main.getByRole('button', { name: label('trips.create.form.departure.label') })
  const first = main.getByTestId('trip-stage-0')
  await first.getByRole('img').first().waitFor()
  await shot('organize-trip-form', {
    region: [heading, title, first],
    highlight: [departure, first],
  })

  const second = main.getByTestId('trip-stage-1')
  await second.getByText(label('trips.sheet.stage.edit')).click()
  const fields = second.getByTestId('stage-fields')
  await fields.getByRole('textbox').first().waitFor()
  await shot('organize-trip-stage', {
    region: [second],
    highlight: [
      fields.getByRole('button', { name: label('trips.create.form.stages.date.label') }),
      second.locator('button', { hasText: label('rides.sheet.block.change') }),
    ],
  })
})

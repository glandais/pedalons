import { test } from './capture'

/** The captures of « Suivre le calendrier » (content/calendar.*.md). */
test('calendar', async ({ page, club, label, signInAs, shot }) => {
  // A month of the grid and its filters do not fit the usual window.
  await page.setViewportSize({ width: 1120, height: 1100 })
  // The administrator: in several teams, so the calendar offers « Toutes mes équipes »
  // (answers.ts leaves out the other language's club).
  await signInAs('julien')
  await page.goto('/calendrier')
  const main = page.getByRole('main')
  // The demo clubs' rides are in June: the empty month offers the way there.
  await main.getByRole('button', { name: label('calendar.emptyMonth.next') }).click()
  const types = main.getByRole('radiogroup').first()
  const scope = main.getByRole('combobox', { name: label('filters.scope.label') })
  const days = main.getByRole('button', { name: /\d{4}$/ })
  await main.getByRole('button', { name: club.name }).first().waitFor()
  await shot('calendar-month', {
    region: [types, days.last()],
    highlight: [types, scope],
  })

  const subscribe = main.getByRole('link', { name: label('calendar.ics.subscribe') })
  const regenerate = main.getByRole('button', { name: label('calendar.ics.regenerate') })
  const copy = main.getByRole('button', { name: label('calendar.ics.copyLink') })
  await shot('calendar-feed', {
    region: [
      main.locator('.mantine-Alert-root').filter({ hasText: label('calendar.ics.description') }),
      copy,
      regenerate,
    ],
    highlight: [subscribe, copy, regenerate],
  })
})

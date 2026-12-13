import { ridePath } from '../support/rides'
import { test } from './capture'

/** The captures of « Météo d'une sortie » (content/ride-weather.*.md): forecast from weather.ts. */
test('ride-weather', async ({ page, club, label, signInAs, shot }) => {
  // A group's route weather is taller than the usual window, under the bar of the groups.
  await page.setViewportSize({ width: 1120, height: 1150 })
  await signInAs('viewer')
  await page.goto(`${ridePath(club.team, club.ride)}?vue=tous`)
  const main = page.getByRole('main')
  const table = main.getByRole('table', { name: label('rides.weather.groups.caption') })
  const title = main.getByRole('heading', { name: label('rides.weather.groups.title') })
  await table.waitFor()
  await shot('ride-weather-groups', { region: [title, table] })

  // A group of the table opens the ride on it, at its route's weather.
  await table.getByRole('row').nth(2).getByRole('link').first().click()
  const section = main.getByRole('region', { name: label('rides.group.weatherTitle') })
  await section.waitFor()
  await shot('ride-weather-route', { region: section })
})

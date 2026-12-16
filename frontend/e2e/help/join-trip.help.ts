import { apiPost } from '../support/api'
import { tripPath } from '../support/routes'
import { test } from './capture'

/** The captures of « Rejoindre un voyage » (content/join-trip.*.md). */
test('join-trip', async ({ page, club, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  // The viewer may be in it from the last run.
  await apiPost(viewer, `/api/teams/${club.team}/trips/${club.trip}/leave`).catch(() => undefined)

  await page.goto(tripPath(club.team, club.trip))
  const main = page.getByRole('main')
  const join = main.getByRole('button', { name: label('trips.detail.actions.join') })
  const stages = main.getByRole('heading', {
    name: label('trips.detail.stages.title'),
    exact: true,
  })
  const stageList = stages.locator('xpath=following-sibling::*[1]')
  await join.waitFor()
  await shot('join-trip-detail', {
    region: [
      main
        .locator('.mantine-Paper-root')
        .filter({ has: page.getByRole('heading', { level: 1 }) })
        .last(),
      stageList,
    ],
    highlight: join,
  })

  await join.click()
  // The stage cards no longer carry « GPS » (docs/LEDGER_*.md WEB-329): the join is done once the
  // trip's action turns into « leave ». The stages' picture and text are redone with the help page.
  await main.getByRole('button', { name: label('trips.detail.actions.leave') }).waitFor()
  await shot('join-trip-stages', {
    region: [stages, stageList],
    highlight: stageList.getByRole('link').first(),
  })
  await apiPost(viewer, `/api/teams/${club.team}/trips/${club.trip}/leave`)
})

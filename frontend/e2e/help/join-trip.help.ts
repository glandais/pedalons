import type { TripDto } from '../../src/api/dto'
import { apiGet, apiPost } from '../support/api'
import { tripPath } from '../support/routes'
import { hydrated } from '../support/ui'
import { test } from './capture'

/** The captures of « Participer à un voyage » (content/join-trip.*.md). */
test('join-trip', async ({ page, club, label, signInAs, shot }) => {
  const viewer = await signInAs('viewer')
  const path = `/api/teams/${club.team}/trips/${club.trip}`
  // The viewer may be in it from the last run.
  await apiPost(viewer, `${path}/leave`).catch(() => undefined)
  const second = (await apiGet<TripDto>(viewer, path)).stages[1]

  // The header, the bar and the stages' column are taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1150 })
  // The bare address opens « Tous » whoever reads: no `?vue=tous` (docs/LEDGER_*.md WEB-329).
  await page.goto(tripPath(club.team, club.trip))
  const main = page.getByRole('main')
  const bar = main.getByTestId('stage-bar')
  const join = main.getByRole('button', { name: label('trips.detail.actions.join') })
  await hydrated(join)
  await shot('join-trip-detail', {
    region: [
      main
        .locator('.mantine-Paper-root')
        .filter({ has: page.getByRole('heading', { level: 1 }) })
        .last(),
      bar,
      main.getByTestId('trip-stages'),
    ],
    highlight: join,
  })

  // The trip's climbs, all stages end to end (WEB-340).
  const climbs = main.getByRole('region', { name: label('publication.climbs.tripTitle') })
  await shot('join-trip-climbs-all', { region: climbs, padding: 0 })

  await join.click()
  await main.getByRole('button', { name: label('trips.detail.actions.leave') }).waitFor()

  // A stage chosen in the bar, on the same page: its name with « J'y vais » and « GPS », the one map.
  const item = bar.getByTestId('stage-bar-item').filter({ hasText: second.name })
  await item.click()
  const panel = main.getByTestId('stage-panel')
  await panel.getByRole('heading', { level: 2, name: second.name, exact: true }).waitFor()
  await panel.getByText(label('trips.stage.joined'), { exact: true }).waitFor()
  const gps = panel.getByTestId('gps-button')
  await hydrated(gps)
  await shot('join-trip-stages', {
    region: [
      bar,
      main.getByTestId('trip-stage-view'),
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: [gps, item],
  })
  await apiPost(viewer, `${path}/leave`)
})

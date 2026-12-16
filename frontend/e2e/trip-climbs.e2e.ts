import { addMember, newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  newRoute,
  newTrip,
  showMap,
  stagePath,
  stubBasemap,
  tripPath,
  windingTrack,
  withRoutesClimbs,
  type GpxPoint,
} from './support/routes'
import { clientNavigate, closeLegendSheet } from './support/ui'

/**
 * The climbs of a trip's page with its stages chosen in place (docs/LEDGER_*.md WEB-340, lot 1): as
 * on a ride's page (`ride-climbs.e2e.ts`) — the layer in the « Légende » of the stage chosen in the
 * bar, the list under its figures, the detail taking the place of the column (a sheet on a phone),
 * `?montee=` in the address, none in the bar's links. A trip of two stages on two routes, each with
 * the two climbs the worker would have found; the page is reached by a client-side navigation. The
 * links from « Tous » are lot 2's (the tests below).
 */

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

async function world(page: import('@playwright/test').Page) {
  const owner = await newUser(unique('Admin montées voyage'))
  const team = await newTeam(owner, unique('Montées voyage'))
  const member = await newUser(unique('Cyclo montées'))
  await addMember(team.slug, member)
  const north = await newRoute(owner, team.slug, unique('Boucle nord'), windingTrack(200))
  const south = await newRoute(
    owner,
    team.slug,
    unique('Boucle sud'),
    windingTrack(200).map(([lat, lon, ele]): GpxPoint => [lat - 0.05, lon, ele])
  )
  await withRoutesClimbs(page, team.slug, [north.slug!, south.slug!])
  const names = [unique('Départ'), unique('Arrivée')]
  const trip = await newTrip(owner, team.slug, unique('Voyage des cols'), [
    { name: names[0], routeSlug: north.slug },
    { name: names[1], routeSlug: south.slug },
  ])
  const stageOf = (index: number) => stagePath(team.slug, trip.slug, trip.stages[index].slug)
  return { owner, member, team, trip, names, stageOf }
}

test('the Légende offers the layer on a stage, never on « Tous », and a row opens the detail in the column', async ({
  page,
  context,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { member, team, trip, stageOf } = await world(page)
  await signIn(context, member)
  await clientNavigate(page, tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await showMap(page)
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /Cols et montées/ })).toHaveCount(0)
  await expect(main.getByTestId('route-climb-row')).toHaveCount(0)

  await clientNavigate(page, stageOf(0))
  await expect(main.getByTestId('route-climb-row')).toHaveCount(2)
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Cols et montées (2)' })).not.toBeChecked()
  await closeLegendSheet(page, hasTouch)

  await main.getByTestId('route-climb-row').first().click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  const detail = main.getByTestId('climb-detail')
  await expect(detail).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Col des Essais' })).toBeVisible()
  await expect(main.getByTestId('stage-panel')).toHaveCount(0)

  await detail.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(detail).toBeHidden()
  await expect(page).not.toHaveURL(/montee=/)
  await expect(main.getByTestId('stage-panel')).toBeVisible()
  await expect(main.getByTestId('route-climb-row')).toHaveCount(2)
})

test('a badge opens the detail, a direct address arrives with it open, the bar drops it', async ({
  page,
  context,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { member, trip, names, stageOf } = await world(page)
  await signIn(context, member)
  await clientNavigate(page, stageOf(1))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await showMap(page)
  await expect(main.locator('canvas').first()).toBeVisible()
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Cols et montées (2)' }).check()
  await expect(page.getByTestId('route-climb-badge')).toHaveCount(2)
  await closeLegendSheet(page, hasTouch)
  await page.getByRole('button', { name: 'Voir le détail : Col des Essais' }).click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  await expect(main.getByTestId('climb-detail')).toBeVisible()

  await clientNavigate(page, `${stageOf(1)}?montee=2`)
  await expect(
    main.getByTestId('climb-detail').getByRole('heading', { name: 'Montée 2' })
  ).toBeVisible()
  const first = page.getByTestId('stage-bar-item').filter({ hasText: names[0] })
  await expect(first).not.toHaveAttribute('href', /[?&]montee=/)
  await first.click()
  await expect(page).not.toHaveURL(/montee=/)
  await expect(main.getByTestId('climb-detail')).toHaveCount(0)
})

test('on a phone the detail is a sheet from the bottom', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  const { member, trip, stageOf } = await world(page)
  await signIn(context, member)
  await clientNavigate(page, `${stageOf(0)}?montee=2`)
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()

  const sheet = page.getByRole('dialog')
  await expect(sheet.getByTestId('climb-detail')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Montée 2' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/montee=/)
})

test('« Tous » sums the trip up, a card’s link and a profile mark open the stage on the climb', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { member, team, trip, stageOf } = await world(page)
  await signIn(context, member)
  await clientNavigate(page, tripPath(team.slug, trip.slug))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()

  await expect(main.getByTestId('trip-climbs-summary')).toContainText(
    '4 montées · 2 cols · 500 m de dénivelé en montée'
  )
  await expect(main.getByTestId('trip-climbs-profile')).toBeVisible()
  await expect(main.getByTestId('trip-climbs-mark')).toHaveCount(4)
  await expect(main.getByTestId('trip-climbs-stage')).toHaveCount(2)

  const second = main.getByTestId('trip-climbs-stage').nth(1)
  await second.getByTestId('child-climb-link').nth(1).click()
  await expect(page).toHaveURL(new RegExp(`${stageOf(1)}\\?montee=2$`))
  await expect(main.getByTestId('climb-detail')).toBeVisible()
  await page.goBack()
  await expect(main.getByTestId('trip-climbs-overview')).toBeVisible()
  await expect(main.getByTestId('climb-detail')).toHaveCount(0)

  const slug = trip.stages[0].slug
  await main
    .locator(`[data-testid="trip-climbs-mark"][data-stage="${slug}"][data-climb="1"]`)
    .click()
  await expect(page).toHaveURL(new RegExp(`${stageOf(0)}\\?montee=1$`))
})

test('a trip of one stage has no « Cols et montées du voyage »', async ({ page, context }) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const owner = await newUser(unique('Admin voyage une étape'))
  const team = await newTeam(owner, unique('Montées une étape'))
  const route = await newRoute(owner, team.slug, unique('Boucle'), windingTrack(200))
  await withRoutesClimbs(page, team.slug, [route.slug!])
  const trip = await newTrip(owner, team.slug, unique('Voyage seul'), [
    { name: unique('Seule'), routeSlug: route.slug },
  ])
  await signIn(context, owner)
  await clientNavigate(page, tripPath(team.slug, trip.slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await expect(page.getByTestId('trip-climbs-overview')).toHaveCount(0)
})

import { newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { newRide, ridePath } from './support/rides'
import {
  newRoute,
  showMap,
  stubBasemap,
  windingTrack,
  withRoutesClimbs,
  type GpxPoint,
} from './support/routes'
import { clientNavigate, closeLegendSheet } from './support/ui'

/**
 * The climbs of a ride's page with its groups chosen in place (docs/LEDGER_*.md WEB-340, lot 1): the
 * « Cols et montées » layer in the « Légende » of the group chosen in the bar, the list under the
 * group's figures, and the detail of a climb taking the place of the column — a sheet from the
 * bottom on a phone. Its number is in the address (`?montee=`), and the bar's links carry none. A
 * ride of two groups on two routes, each with the two climbs the worker would have found (as
 * `route-climbs.e2e.ts`); the page is reached by a client-side navigation. The links from « Tous »
 * are lot 2's (the tests below).
 */

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

async function world(page: import('@playwright/test').Page, extra = false) {
  const owner = await newUser(unique('Admin montées sortie'))
  const team = await newTeam(owner, unique('Montées sortie'))
  const north = await newRoute(owner, team.slug, unique('Boucle nord'), windingTrack(200))
  const south = await newRoute(
    owner,
    team.slug,
    unique('Boucle sud'),
    windingTrack(200).map(([lat, lon, ele]): GpxPoint => [lat - 0.05, lon, ele])
  )
  await withRoutesClimbs(page, team.slug, [north.slug!, south.slug!])
  const [first, second] = [unique('Chill'), unique('Rapide')]
  // `extra`: a third group on the first group's route, and a fourth without any (the « Tous » table)
  const ride = await newRide(owner, team.slug, unique('Sortie des cols'), {
    groups: [
      { name: first, routeSlug: north.slug },
      { name: second, routeSlug: south.slug },
      ...(extra ? [{ name: 'Balade', routeSlug: north.slug }, { name: 'Sans parcours' }] : []),
    ],
  })
  const secondId = ride.groups.find((g) => g.name === second)!.id
  const groupPath = (id: string) => `${ridePath(team.slug, ride.slug)}/groupes/${id}`
  const firstId = ride.groups.find((g) => g.name === first)!.id
  return { owner, team, ride, first, second, firstId, secondId, groupPath }
}

test('the Légende offers the layer on a group, never on « Tous », and a row opens the detail in the column', async ({
  page,
  context,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, team, ride, firstId, groupPath } = await world(page)
  await signIn(context, owner)
  await clientNavigate(page, `${ridePath(team.slug, ride.slug)}?vue=tous`)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
  await showMap(page)

  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: /Cols et montées/ })).toHaveCount(0)
  await expect(main.getByTestId('route-climb-row')).toHaveCount(0)

  await clientNavigate(page, groupPath(firstId))
  await expect(main.getByTestId('route-climb-row')).toHaveCount(2)
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await expect(page.getByRole('checkbox', { name: 'Cols et montées (2)' })).not.toBeChecked()
  await closeLegendSheet(page, hasTouch)

  await main.getByTestId('route-climb-row').first().click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  const detail = main.getByTestId('climb-detail')
  await expect(detail).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Col des Essais' })).toBeVisible()
  // The detail takes the column's place
  await expect(main.getByTestId('group-panel')).toHaveCount(0)

  await detail.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(detail).toBeHidden()
  await expect(page).not.toHaveURL(/montee=/)
  await expect(main.getByTestId('group-panel')).toBeVisible()
  await expect(main.getByTestId('route-climb-row')).toHaveCount(2)
})

test('a badge of the map opens the detail, and an address with ?montee= arrives with it open', async ({
  page,
  context,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, ride, secondId, groupPath } = await world(page)
  await signIn(context, owner)
  await clientNavigate(page, groupPath(secondId))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
  await showMap(page)
  await expect(main.locator('canvas').first()).toBeVisible()

  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  await page.getByRole('checkbox', { name: 'Cols et montées (2)' }).check()
  await expect(page.getByTestId('route-climb-badge')).toHaveCount(2)
  await closeLegendSheet(page, hasTouch)
  await page.getByRole('button', { name: 'Voir le détail : Col des Essais' }).click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  await expect(main.getByTestId('climb-detail')).toBeVisible()

  await clientNavigate(page, `${groupPath(secondId)}?montee=2`)
  await expect(main.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()
  await expect(
    main.getByTestId('climb-detail').getByRole('heading', { name: 'Montée 2' })
  ).toBeVisible()
})

test('changing group in the bar drops the climb from the address', async ({ page, context }) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, first, second, secondId, groupPath } = await world(page)
  await signIn(context, owner)
  await clientNavigate(page, `${groupPath(secondId)}?montee=1`)
  const main = page.getByRole('main')
  await expect(main.getByTestId('climb-detail')).toBeVisible()
  // The bar is above the column: the detail does not hide it
  const bar = page.getByTestId('group-bar')
  await expect(bar.getByRole('link', { name: first })).not.toHaveAttribute('href', /[?&]montee=/)
  await bar.getByRole('link', { name: first }).click()
  await expect(page).not.toHaveURL(/montee=/)
  await expect(main.getByTestId('climb-detail')).toHaveCount(0)
  await expect(bar.getByRole('link', { name: second })).toBeVisible()
})

test('on a phone the detail is a sheet from the bottom', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  const { owner, ride, firstId, groupPath } = await world(page)
  await signIn(context, owner)
  await clientNavigate(page, `${groupPath(firstId)}?montee=2`)
  await expect(page.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()

  const sheet = page.getByRole('dialog')
  await expect(sheet.getByTestId('climb-detail')).toBeVisible()
  await expect(sheet.getByRole('heading', { name: 'Montée 2' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/montee=/)
})

test('« Tous » lists one column per route, a climb opens its group on it, Back returns to « Tous »', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, team, ride, first, secondId, groupPath } = await world(page, true)
  await signIn(context, owner)
  await clientNavigate(page, `${ridePath(team.slug, ride.slug)}?vue=tous`)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: ride.name })).toBeVisible()

  const overview = main.getByTestId('ride-climbs-overview')
  await expect(overview).toBeVisible()
  const columns = overview.getByTestId('ride-climbs-column')
  await expect(columns).toHaveCount(3)
  await expect(columns.nth(0).getByRole('heading', { level: 3 })).toHaveText(`${first} · Balade`)
  await expect(columns.nth(0).getByTestId('child-climb-link')).toHaveCount(2)
  await expect(columns.nth(0).getByTestId('child-climb-link').first()).toContainText(
    'Col des Essais'
  )
  await expect(overview.getByTestId('ride-climbs-no-route')).toHaveText('Pas de parcours')

  const link = columns.nth(1).getByTestId('child-climb-link').first()
  await expect(link).toContainText('Col des Essais')
  await expect(link).toHaveAttribute('href', new RegExp(`/groupes/${secondId}\\?montee=1$`))
  await link.click()
  await expect(page).toHaveURL(new RegExp(`${groupPath(secondId)}\\?montee=1$`))
  const detail = main.getByTestId('climb-detail')
  await expect(detail.getByRole('heading', { name: 'Col des Essais' })).toBeVisible()
  await expect(overview).toHaveCount(0)

  await page.goBack()
  await expect(page).toHaveURL(/vue=tous/)
  await expect(main.getByTestId('ride-climbs-overview')).toBeVisible()
  await expect(main.getByTestId('climb-detail')).toHaveCount(0)
})

test('« ← Montées » after a link from « Tous » stays on the group, the focus on the row', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, team, ride, secondId, groupPath } = await world(page, true)
  await signIn(context, owner)
  await clientNavigate(page, `${ridePath(team.slug, ride.slug)}?vue=tous`)
  const main = page.getByRole('main')
  await main
    .getByTestId('ride-climbs-column')
    .nth(1)
    .getByTestId('child-climb-link')
    .first()
    .click()
  const detail = main.getByTestId('climb-detail')
  await expect(detail).toBeVisible()
  await detail.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(page).toHaveURL(new RegExp(`${groupPath(secondId)}$`))
  await expect(main.locator('[data-testid="route-climb-row"][data-climb="1"]')).toBeFocused()
})

test('on a phone the columns are stacked and a link opens the sheet', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  const { owner, team, ride } = await world(page, true)
  await signIn(context, owner)
  await clientNavigate(page, `${ridePath(team.slug, ride.slug)}?vue=tous`)
  const columns = page.getByTestId('ride-climbs-column')
  await expect(columns.first()).toBeVisible()
  const [a, b] = [await columns.nth(0).boundingBox(), await columns.nth(1).boundingBox()]
  expect(b!.y).toBeGreaterThanOrEqual(a!.y + a!.height - 1)
  await columns.nth(1).getByTestId('child-climb-link').first().click()
  await expect(page.getByRole('dialog').getByTestId('climb-detail')).toBeVisible()
})

test('a chosen group has no « Cols et montées » of the ride', async ({ page, context }) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, firstId, groupPath } = await world(page, true)
  await signIn(context, owner)
  await clientNavigate(page, groupPath(firstId))
  await expect(page.getByTestId('route-climb-row').first()).toBeVisible()
  await expect(page.getByTestId('ride-climbs-overview')).toHaveCount(0)
})

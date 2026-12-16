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
import { clientNavigate } from './support/ui'

/**
 * The climbs of a ride's page with its groups chosen in place (docs/LEDGER_*.md WEB-340, lot 1): the
 * « Cols et montées » layer in the « Légende » of the group chosen in the bar, the list under the
 * group's figures, and the detail of a climb taking the place of the column — a sheet from the
 * bottom on a phone. Its number is in the address (`?montee=`), and the bar's links carry none. A
 * ride of two groups on two routes, each with the two climbs the worker would have found (as
 * `route-climbs.e2e.ts`); the page is reached by a client-side navigation. The links from « Tous »
 * are lot 2's.
 */

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

async function world(page: import('@playwright/test').Page) {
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
  const ride = await newRide(owner, team.slug, unique('Sortie des cols'), {
    groups: [
      { name: first, routeSlug: north.slug },
      { name: second, routeSlug: south.slug },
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
  await expect(bar.getByRole('link', { name: first })).not.toHaveAttribute('href', /montee/)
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

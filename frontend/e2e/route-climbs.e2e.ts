import type { Locator, Page } from '@playwright/test'
import type { TrackDto } from '../src/api/dto'
import { newTeam, newUser, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import { climbsOf, newRoute, routePath, showMap, stubBasemap, windingTrack } from './support/routes'
import { clientNavigate } from './support/ui'

/**
 * The climbs of a route's page (docs/LEDGER_*.md WEB-339): the « Cols et montées » layer of the
 * map's « Légende », and the detail of a climb in a panel — from the list or from the map, its number
 * in the address (`?montee=`). On a phone the panel is a sheet from the bottom.
 *
 * The stack's route has no climb to speak of: the browser is handed the route with two climbs the
 * worker would have found (as `withTrackSurfaces` does for the surface). The page is reached by a
 * client-side navigation, the only read that goes through the browser.
 */

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

/** Whole on screen, under the sticky header. */
async function below(page: Page, target: Locator) {
  const header = await page.getByRole('banner').boundingBox()
  const box = await target.boundingBox()
  if (!header || !box) return false
  return box.y >= header.y + header.height && box.y + box.height <= page.viewportSize()!.height
}

async function routeWithClimbs(page: Page, label: string) {
  const owner = await newUser(unique('Admin montées'))
  const team = await newTeam(owner, unique(`Montées ${label}`))
  const name = unique('Boucle des cols')
  const route = await newRoute(owner, team.slug, name, windingTrack(300))
  const apiPath = `/api/teams/${team.slug}/routes/${route.slug}`
  await page.route(
    (url) => url.pathname === apiPath,
    async (handler) => {
      if (handler.request().method() !== 'GET') return handler.continue()
      const response = await handler.fetch()
      const body = (await response.json()) as { tracks: TrackDto[] }
      body.tracks = body.tracks.map((track) => ({ ...track, climbs: climbsOf(track) }))
      return handler.fulfill({ response, json: body })
    }
  )
  return { owner, team, name, route }
}

test('a row of the list opens the climb in a panel, its number in the address, and « ← Montées » closes it', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, team, name, route } = await routeWithClimbs(page, 'liste')
  await signIn(context, owner)
  await clientNavigate(page, routePath(team.slug, route.slug!))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible()
  await showMap(page)

  await expect(main.getByTestId('route-climb-row')).toHaveCount(2)
  await main.getByTestId('route-climb-row').first().click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  const detail = main.getByTestId('climb-detail')
  await expect(detail).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Col des Essais' })).toBeVisible()
  // The grade is written on the profile, not told by the colour alone
  await expect(detail.getByTestId('climb-section-grade').first()).toContainText('%')
  await expect(detail.getByText('Profil de la montée')).toBeVisible()
  // The page went up to the map: the detail's first control is under the sticky header, not behind.
  const back = detail.getByRole('button', { name: 'Revenir à la liste des montées' })
  await expect.poll(() => below(page, back)).toBe(true)

  await back.click()
  await expect(detail).toBeHidden()
  // And back down to the list, its title in sight too.
  const title = main.getByRole('heading', { name: 'Cols et montées (2)' })
  await expect.poll(() => below(page, title)).toBe(true)
  await expect(page).not.toHaveURL(/montee=/)
})

test('the Légende offers the climbs layer, off at first, and a summit badge opens the detail', async ({
  page,
  context,
  hasTouch,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 })
  const { owner, team, name, route } = await routeWithClimbs(page, 'couche')
  await signIn(context, owner)
  await clientNavigate(page, routePath(team.slug, route.slug!))
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name })).toBeVisible()
  await showMap(page)
  await expect(main.locator('canvas').first()).toBeVisible()

  await expect(page.getByTestId('route-climb-badge')).toHaveCount(0)
  await main.getByRole('button', { name: 'Légende', exact: true }).click()
  const layer = page.getByRole('checkbox', { name: 'Cols et montées (2)' })
  await expect(layer).not.toBeChecked()
  await layer.check()
  await expect(page.getByTestId('route-climb-badge')).toHaveCount(2)
  // On a touch screen the legend is a sheet over the page (WEB-283): closed to reach the map.
  if (hasTouch) {
    await page.keyboard.press('Escape')
    await expect(layer).toBeHidden()
  }

  await page.getByRole('button', { name: 'Voir le détail : Col des Essais' }).click()
  await expect(page).toHaveURL(/[?&]montee=1(&|$)/)
  await expect(main.getByTestId('climb-detail')).toBeVisible()
})

test('an address with ?montee= opens the climb, and on a phone it is a sheet from the bottom', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 390, height: 800 })
  const { owner, team, name, route } = await routeWithClimbs(page, 'telephone')
  await signIn(context, owner)
  await clientNavigate(page, `${routePath(team.slug, route.slug!)}?montee=2`)
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()

  const sheet = page.getByRole('dialog')
  const detail = sheet.getByTestId('climb-detail')
  await expect(detail).toBeVisible()
  await expect(detail.getByRole('heading', { name: 'Montée 2' })).toBeVisible()
  await sheet.getByRole('button', { name: 'Revenir à la liste des montées' }).click()
  await expect(sheet).toBeHidden()
  await expect(page).not.toHaveURL(/montee=/)
})

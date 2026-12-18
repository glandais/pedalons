import type { Page } from '@playwright/test'
import { apiPost } from './support/api'
import { addMember, newTeam, newUser, roleSession, signIn } from './support/data'
import { expect, test, unique } from './support/fixtures'
import {
  newRoute,
  newTrip,
  showMap,
  stagePath,
  stubBasemap,
  tripPath,
  windingTrack,
  type GpxPoint,
} from './support/routes'
import { hydrated } from './support/ui'

/**
 * A trip's page with its stages chosen in place (docs/LEDGER_*.md WEB-329): a bar of links, « Tous »
 * then one per stage, on ONE page — choosing a stage, changing it or going back never reloads the
 * page (the trip's h1 stays the very same node). A trip of three stages: the first two on a route
 * each, the third without one.
 */

async function world() {
  const owner = await roleSession('admin')
  const team = await newTeam(owner, unique('Étapes sur la page'))
  const member = await newUser(unique('Cyclo voyageuse'))
  await addMember(team.slug, member)
  const north = await newRoute(owner, team.slug, unique('Boucle nord'), windingTrack(200))
  const south = await newRoute(
    owner,
    team.slug,
    unique('Boucle sud'),
    windingTrack(200).map(([lat, lon, ele]): GpxPoint => [lat - 0.05, lon, ele])
  )
  const names = [unique('Départ'), unique('Milieu'), unique('Arrivée')]
  const trip = await newTrip(owner, team.slug, unique('Voyage trois étapes'), [
    { name: names[0], routeSlug: north.slug },
    { name: names[1], routeSlug: south.slug },
    { name: names[2] },
  ])
  return { owner, team, member, trip, names }
}

/** Keeps the page's h1 node: a reloaded page (or a remounted view) is another node. */
async function markHeading(page: Page) {
  await page.locator('h1').evaluate((el) => {
    ;(window as unknown as { __probe?: Element }).__probe = el
  })
}

/** Still the very h1 `markHeading` held. */
async function expectSamePage(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as { __probe?: Element }).__probe === document.querySelector('h1')
      )
    )
    .toBe(true)
}

/** Keeps a handle on the map's canvas element: a remounted map is another node. */
async function markCanvas(page: Page) {
  const canvas = page.locator('canvas.maplibregl-canvas')
  await expect(canvas).toHaveCount(1, { timeout: 20_000 })
  await canvas.evaluate((el) => {
    ;(window as unknown as { __canvasProbe?: Element }).__canvasProbe = el
  })
}

/** Still the very canvas `markCanvas` held, and still the only one. */
async function expectSameCanvas(page: Page) {
  await expect(page.locator('canvas.maplibregl-canvas')).toHaveCount(1)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          (window as unknown as { __canvasProbe?: Element }).__canvasProbe ===
          document.querySelector('canvas.maplibregl-canvas')
      )
    )
    .toBe(true)
}

const barItem = (page: Page, name: string) =>
  page.getByTestId('stage-bar-item').filter({ hasText: name })
const barAll = (page: Page) => page.getByTestId('stage-bar-all')
const panel = (page: Page) => page.getByTestId('stage-panel')
const stageTitle = (page: Page, name: string) =>
  panel(page).getByRole('heading', { level: 2, name, exact: true })

test.beforeEach(async ({ page }) => {
  await stubBasemap(page)
})

test('choosing a stage, changing it and going back keep the same page and the same map', async ({
  page,
  context,
}) => {
  const { team, member, trip, names } = await world()
  await signIn(context, member)
  await page.goto(tripPath(team.slug, trip.slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await markHeading(page)
  await showMap(page)
  await markCanvas(page)
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  // On « Tous », the cards carry no « GPS ».
  await expect(page.getByTestId('gps-button')).toHaveCount(0)

  // « Tous » to a stage: a new entry, the stage's own address.
  await hydrated(barItem(page, names[0]))
  await barItem(page, names[0]).click()
  await expect(page).toHaveURL(new RegExp(`${tripPath(team.slug, trip.slug)}/etapes/[^/?]+$`))
  await expect(barItem(page, names[0])).toHaveAttribute('aria-current', 'true')
  await expect(stageTitle(page, names[0])).toBeVisible()
  await expect(panel(page).getByTestId('gps-button')).toBeVisible()
  await expectSamePage(page)
  await expectSameCanvas(page)

  // From one stage to the other: the entry is replaced, and the one map stays.
  await barItem(page, names[1]).click()
  await expect(barItem(page, names[1])).toHaveAttribute('aria-current', 'true')
  await expect(stageTitle(page, names[1])).toBeVisible()
  await expect(stageTitle(page, names[0])).toHaveCount(0)
  await expectSamePage(page)
  await expectSameCanvas(page)

  // So « back » leaves the stages for the trip's « Tous », not for the first stage.
  await page.goBack()
  await expect(page).toHaveURL(new RegExp(`${tripPath(team.slug, trip.slug)}(\\?vue=tous)?$`))
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expect(panel(page)).toHaveCount(0)
  await expectSamePage(page)
  await expectSameCanvas(page)

  // The stage without a route: the one map stays (every trace neutral, no layer), no figures (WEB-329).
  await barItem(page, names[2]).click()
  await expect(stageTitle(page, names[2])).toBeVisible()
  await expectSameCanvas(page)
  await expect(page.getByTestId('stage-stats')).toHaveCount(0)
  await expect(page.getByTestId('trip-stage-view').getByText('Parcours à venir')).toBeVisible()
  await expect(panel(page).getByTestId('gps-button')).toHaveCount(0)
  await expectSamePage(page)
})

test('« Pente » on « Tous » opens the first stage with a route in that layer, on the same map', async ({
  page,
  context,
}) => {
  const { team, member, trip, names } = await world()
  await signIn(context, member)
  await page.goto(tripPath(team.slug, trip.slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await showMap(page)
  await markCanvas(page)

  const mode = page.getByTestId('trip-map-mode')
  await hydrated(mode)
  await expect(mode).toContainText('Étapes')
  await expect(mode).toContainText('Pente')

  // Slope is the default mode, so the address carries no `?color=`.
  await mode.getByText('Pente', { exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/etapes/${trip.stages[0].slug}$`))
  await expect(barItem(page, names[0])).toHaveAttribute('aria-current', 'true')
  await expectSameCanvas(page)
  // On a stage the switch, if any (a forecast adds Météo and Difficulté), holds the stage's
  // modes, slope chosen — never the overview's « Étapes ».
  if (await mode.count()) {
    await expect(mode.getByRole('radio', { name: 'Pente' })).toBeChecked()
    await expect(mode).not.toContainText('Étapes')
  }

  await page.goBack()
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expectSameCanvas(page)
})

test("the stage's address opened from scratch is the trip on that stage, and an unknown stage falls back to « Tous »", async ({
  page,
  context,
}) => {
  const { team, member, trip, names } = await world()
  await signIn(context, member)

  await page.goto(stagePath(team.slug, trip.slug, trip.stages[1].slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await expect(barItem(page, names[1])).toHaveAttribute('aria-current', 'true')
  await expect(stageTitle(page, names[1])).toBeVisible()

  await page.goto(stagePath(team.slug, trip.slug, 'etape-inconnue'))
  await expect(page.getByTestId('stage-not-found')).toBeVisible()
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expect(panel(page)).toHaveCount(0)
})

test('each view has its own thread, one link away from the other', async ({ page, context }) => {
  const { team, member, trip, names } = await world()
  const comment = unique('Bon courage pour le départ')
  await apiPost(member, `/api/teams/${team.slug}/stages/${trip.stages[0].slug}/comments`, {
    content: comment,
  })

  await signIn(context, member)
  await page.goto(tripPath(team.slug, trip.slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Commentaires (0)' })).toBeVisible()

  // « Tous » points at the thread of the stage that has comments, and unrolls it.
  const links = page.getByTestId('stage-thread-links')
  await expect(links).toContainText(names[0])
  await hydrated(links.getByRole('link'))
  await links.getByRole('link').click()
  await expect(page).toHaveURL(new RegExp(`/etapes/${trip.stages[0].slug}$`))
  await expect(page.getByRole('heading', { name: 'Commentaires (1)' })).toBeVisible()
  await expect(page.getByText(comment, { exact: true })).toBeVisible()

  // And the stage points back at the trip's own thread, on « Tous ».
  await page.getByTestId('trip-thread-link').getByRole('link').click()
  await expect(barAll(page)).toHaveAttribute('aria-current', 'true')
  await expect(page.getByRole('heading', { name: 'Commentaires (0)' })).toBeVisible()
  await expect(page.getByText(comment, { exact: true })).toHaveCount(0)
})

test('on a phone, the bar scrolls under the header and keeps the chosen stage in sight', async ({
  page,
  context,
  isMobile,
}) => {
  test.skip(!isMobile, 'the scrolling row is the phone layout')
  const { team, member, trip, names } = await world()
  await signIn(context, member)
  // The last stage's address: the row is wider than the screen, scrolled so that the stage shows.
  await page.goto(stagePath(team.slug, trip.slug, trip.stages[2].slug))
  await expect(page.getByRole('heading', { level: 1, name: trip.name })).toBeVisible()
  const bar = page.getByTestId('stage-bar')
  await expect(barItem(page, names[2])).toHaveAttribute('aria-current', 'true')
  await expect.poll(() => bar.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true)
  await expect.poll(() => bar.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
  // Not 1: the row scrolls by whole pixels, the buttons' widths are not
  await expect(barItem(page, names[2])).toBeInViewport({ ratio: 0.99 })
  // Another stage chosen: the row follows it.
  await hydrated(barItem(page, names[0]))
  await barItem(page, names[0]).click()
  await expect(barItem(page, names[0])).toHaveAttribute('aria-current', 'true')
  await expect(barItem(page, names[0])).toBeInViewport({ ratio: 0.99 })
  // Down the page, the bar stays on screen at the top: nothing is stuck at the bottom, « Rejoindre » is in the header.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(bar).toBeInViewport()
  await expect
    .poll(() => bar.evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThanOrEqual(80)
  await expect(page.getByTestId('group-join-bar')).toHaveCount(0)
})

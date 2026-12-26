import type { Page } from '@playwright/test'
import { pathVariants } from '../../src/config/paths.generated'
import { richText, toolbarButton } from '../support/editor'
import { showMap } from '../support/routes'
import { hydrated } from '../support/ui'
import { RIDE, SESSION_COOKIE_VALUE, TEAM } from './data'
import { MAP_AT, PLACE, expect, openEnforced, test } from './fixtures'
import { SITE } from './ports'

/**
 * The main pages of the site under its full CSP, enforced (docs/LEDGER_*.md SEC-40). The `csp` fixture
 * fails each test on any violation, uncaught error or unknown request; the tests bring the pages to
 * what loads code and hosts of its own. See e2e/README.md « The CSP check ».
 */

/** The map is up: its canvas, and MapLibre's worker, which `worker-src 'self'` must let start. */
async function mapReady(page: Page) {
  await expect(page.locator('canvas.maplibregl-canvas')).toBeVisible()
  await expect
    .poll(() => page.workers().map((worker) => new URL(worker.url()).pathname))
    .toContainEqual(expect.stringMatching(/^\/assets\/maplibre-gl-worker-.*\.js$/))
}

test('home, signed out', async ({ page }) => {
  await openEnforced(page, pathVariants.home().fr)
  await expect(page.getByRole('main').getByText(RIDE.name).first()).toBeVisible()
  await page.waitForLoadState('networkidle')
})

test('teams', async ({ page }) => {
  await openEnforced(page, pathVariants.teams().fr)
  await expect(page.getByRole('main').getByText(TEAM.name).first()).toBeVisible()
  await page.waitForLoadState('networkidle')
})

test('a ride and its map', async ({ page, csp }) => {
  await openEnforced(page, pathVariants.ride(TEAM.slug, RIDE.slug).fr)
  await expect(page.getByRole('heading', { level: 1, name: RIDE.name })).toBeVisible()
  await showMap(page)
  await mapReady(page)
  await expect.poll(() => csp.external.join('\n')).toContain('/dist/style-road.json')
  await page.waitForLoadState('networkidle')
})

test('the map: basemaps, place search, relief and contour lines', async ({ page, csp }) => {
  const asked = (part: string) =>
    expect.poll(() => csp.external.some((url) => url.includes(part)), { message: part }).toBe(true)

  await openEnforced(page, `${pathVariants.gpxToolsBlankMap().fr}?map=12/${MAP_AT[1]}/${MAP_AT[0]}`)
  await mapReady(page)
  const styles = page.getByRole('button', { name: 'Changer le style' })

  await test.step('the vector basemap, with its sprites and glyphs', async () => {
    await asked('cdn.jsdelivr.net/npm/@glandais/cycling-style@')
    await asked('tiles.versatiles.org/tiles/')
    await asked('tiles.versatiles.org/glyphs/')
    await asked('glandais.github.io/cycling-style/sprites/')
  })

  await test.step('the place search', async () => {
    await page.getByPlaceholder('Rechercher un lieu…').fill('Greno')
    await asked('api-eu.stadiamaps.com/geocoding/')
    await expect(page.getByText(PLACE.properties.name).first()).toBeVisible()
    await page.keyboard.press('Escape')
  })

  await test.step('3D terrain, hillshade and contour lines', async () => {
    await styles.click()
    // Contours first, alone: MapLibre's own relief would ask for the same elevation tiles.
    await page.getByRole('switch', { name: 'Courbes de niveau' }).check({ force: true })
    await asked('tiles.mapterhorn.com/tilejson.json')
    await asked('tiles.mapterhorn.com/1')
    await page.getByRole('switch', { name: 'Terrain 3D' }).check({ force: true })
    await page.getByRole('switch', { name: 'Ombrage' }).check({ force: true })
    await page.waitForLoadState('networkidle')
    await styles.click()
  })

  for (const [label, host] of [
    ['IGN (France)', 'data.geopf.fr/tiles/'],
    ['Satellite (ESRI)', 'server.arcgisonline.com/'],
    ['OpenStreetMap', 'tile.openstreetmap.org/'],
  ]) {
    await test.step(`the basemap ${label}`, async () => {
      await styles.click()
      await page.getByRole('button', { name: label, exact: true }).click()
      await asked(host)
    })
  }
  await page.waitForLoadState('networkidle')
})

test('the rich text editor, signed in', async ({ page, context }) => {
  await context.addCookies([{ name: 'refresh_token', value: SESSION_COOKIE_VALUE, url: SITE }])
  await openEnforced(page, pathVariants.postNew(TEAM.slug).fr)
  const main = page.getByRole('main')
  await expect(main.getByRole('heading', { level: 1, name: 'Créer une publication' })).toBeVisible()

  const editor = richText(main)
  await expect(editor).toBeVisible()
  await hydrated(toolbarButton(main, 'Gras'))
  await editor.click()
  await toolbarButton(main, 'Titre 2').click()
  await page.keyboard.type('Au programme')
  await page.keyboard.press('Enter')
  await toolbarButton(main, 'Gras').click()
  await page.keyboard.type('Départ à 8 h')
  await toolbarButton(main, 'Gras').click()
  await page.keyboard.press('Enter')
  await toolbarButton(main, 'Liste à puces').click()
  await page.keyboard.type('Casque')

  await expect(editor.getByRole('heading', { level: 2 })).toHaveText('Au programme')
  await expect(editor.locator('strong')).toHaveText('Départ à 8 h')
  await expect(editor.getByRole('listitem')).toHaveText('Casque')
  await page.waitForLoadState('networkidle')
})

test('the service worker and the manifest', async ({ page, context }) => {
  await openEnforced(page, pathVariants.home().fr)
  // sw.js claims its clients once active.
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated')
  expect(context.serviceWorkers().map((worker) => worker.url())).toEqual([`${SITE}/sw.js`])

  // Headless Chromium reads the manifest only when asked: this is the page's own fetch of it.
  const devtools = await context.newCDPSession(page)
  const manifest = await devtools.send('Page.getAppManifest')
  expect(manifest.errors).toEqual([])
  expect(JSON.parse(manifest.data ?? '')).toMatchObject({ name: 'Pédalons', start_url: '/' })
})

/**
 * The witness: if the watch stopped seeing violations, every test above would pass for nothing. The
 * `eval` is caught, as Zod's was; both run from a timer, since DevTools lets `evaluate` itself off the
 * policy.
 */
test('witness: a caught eval and a refused host are both seen', async ({ page, csp }) => {
  await openEnforced(page, pathVariants.home().fr)
  await page.waitForLoadState('networkidle')
  expect(csp.violations).toEqual([])

  await page.evaluate(() => {
    setTimeout(() => {
      try {
        new Function('')
      } catch {
        // Refused, and silent: the console shows nothing.
      }
      fetch('https://hors-politique.test/').catch(() => {})
    })
  })
  await expect
    .poll(() => csp.violations.map(({ directive, blocked }) => `${directive} ${blocked}`))
    .toEqual(['script-src eval', 'connect-src https://hors-politique.test/'])
  // Provoked, so taken out of what the fixture refuses.
  csp.violations.length = 0
})

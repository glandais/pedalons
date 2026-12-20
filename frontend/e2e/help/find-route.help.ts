import { routePath } from '../support/routes'
import { hydrated } from '../support/ui'
import { test } from './capture'

/** The captures of « Trouver un parcours » (content/find-route.*.md). */
test('find-route', async ({ page, club, label, signInAs, shot }) => {
  await signInAs('viewer')

  await page.goto(`/equipes/${club.team}/parcours`)
  const main = page.getByRole('main')
  const search = main.getByPlaceholder(label('routes.list.search.placeholder'))
  const filters = main.getByRole('button', { name: label('list.filters.toggle') })
  const views = main.getByRole('radiogroup', { name: label('listView.label') })
  // In lines: the cards' thumbnails would leave no room for the controls the steps name.
  await views.getByTestId('list-view-row').click()
  const rows = main.getByRole('link', { name: label('routes.thumbnail.alt') })
  await rows.nth(3).waitFor()
  await shot('find-route-list', {
    region: [
      main.getByRole('heading', { name: label('routes.list.title'), exact: true }),
      rows.nth(3),
    ],
    highlight: [search, filters, views],
  })

  await page.goto(routePath(club.team, club.routes.lac))
  const colorBy = main.getByRole('radiogroup', { name: label('routes.surface.colorBy.label') })
  await colorBy.waitFor()
  await shot('find-route-detail', {
    region: [page.locator('canvas.maplibregl-canvas').first(), colorBy],
    highlight: colorBy,
  })
  const climbsTitle = label('routes.detail.climbs.title')
  // The climbs (WEB-339): the layer ticked in the legend, then the detail of the longest.
  await page.goto(routePath(club.team, club.routes.forclaz))
  const map = page.locator('canvas.maplibregl-canvas').first()
  const row = main.getByTestId('route-climb-row').last()
  await hydrated(row)
  const layer = page.getByRole('checkbox', { name: new RegExp(`^${climbsTitle}`) })
  if (!(await layer.isVisible())) {
    await main.getByRole('button', { name: label('map.legend.title'), exact: true }).click()
  }
  await layer.check()
  await page.getByTestId('route-climb-badge').first().waitFor()
  await shot('find-route-climbs-layer', {
    region: map,
    highlight: layer,
    // The next block starts a few pixels under the map.
    padding: { bottom: 0 },
  })

  await row.click()
  const panel = main.getByTestId('climb-panel')
  await panel.waitFor()
  // The panel scrolls within the map's height: whole, for the picture.
  await panel.evaluate((node) => (node.style.maxHeight = 'none'))
  await shot('find-route-climb-detail', {
    region: [map, panel],
    highlight: panel.getByTestId('climb-back'),
  })
})

import { routePath } from '../support/routes'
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
})

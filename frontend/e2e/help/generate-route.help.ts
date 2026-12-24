import { nightLoops } from './answers'
import { expect, test } from './capture'
import { recordRoutes } from './content'

/** The captures of « Générer un parcours » (content/generate-route.*.md). */
test('generate-route', async ({ page, club, label, signInAs, shot, openInTeam }) => {
  const julien = await signInAs('julien')
  // The proposals are demo routes: their figures are the routes' own, as the stack stored them.
  await recordRoutes(julien, club.team, club.routes, ['forclaz', 'lac', 'semnoz'])
  await openInTeam('/parcours/generer')
  const generate = page.getByRole('button', { name: label('routeGenerator.generate'), exact: true })
  await generate.waitFor()
  await shot('generate-route-form', {
    region: [
      page.getByRole('heading', { name: label('routeGenerator.title') }),
      generate,
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: generate,
    // « Aucune proposition » starts under the button.
    hide: page
      .locator('.mantine-Paper-root')
      .filter({ hasText: label('routeGenerator.empty.title') }),
  })

  // The three proposals stack under the form: taller than the usual window.
  await page.setViewportSize({ width: 1120, height: 1400 })
  await generate.click()
  const open = page.getByRole('button', { name: label('routeGenerator.card.open') })
  await open.first().waitFor()
  // The three proposals, and « Autres propositions » under them.
  await expect(page.getByTestId('generated-route-card')).toHaveCount(3)
  await shot('generate-route-proposals', {
    region: [
      ...(await page.getByTestId('generated-route-card').all()),
      page.getByRole('button', { name: label('routeGenerator.more') }),
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: open.first(),
  })

  // Nothing generated yet: the loops prepared overnight take the place of the proposals.
  await page.route(`**/api/teams/${club.team}/route-generator/catalog?*`, (route) =>
    route.fulfill({ json: nightLoops() })
  )
  await openInTeam('/parcours/generer')
  const rose = page.getByTestId('catalog-rose')
  await rose.waitFor()
  await shot('generate-route-night', {
    region: [rose, page.locator('canvas.maplibregl-canvas').first()],
    highlight: rose.getByRole('button', { name: label('routeGenerator.card.open') }),
  })
})

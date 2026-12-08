import { test } from './capture'

/** The captures of « Générer un parcours » (content/generate-route.*.md). */
test('generate-route', async ({ page, label, signInAs, shot, openInTeam }) => {
  await signInAs('julien')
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
  })

  await generate.click()
  const open = page.getByRole('button', { name: label('routeGenerator.card.open') })
  await open.first().waitFor()
  await shot('generate-route-proposals', {
    region: [
      page.getByTestId('generated-route-card').first(),
      page.locator('canvas.maplibregl-canvas').first(),
    ],
    highlight: open.first(),
  })
})

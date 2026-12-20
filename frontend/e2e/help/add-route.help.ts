import { settled, test } from './capture'

/** The captures of « Ajouter un parcours » (content/add-route.*.md). */
test('add-route', async ({ page, club, label, signInAs, shot }) => {
  await signInAs('julien')
  await page.goto(`/equipes/${club.team}/parcours`)
  const more = page.getByRole('main').getByRole('button', { name: label('aria.createOther') })
  await more.click()
  const menu = page.getByRole('menu')
  await menu.waitFor()
  await shot('add-route-menu', {
    region: [page.getByRole('main').getByRole('heading', { level: 2 }).first(), more, menu],
    highlight: more,
    // The menu ends across the first cards.
    hide: page
      .getByRole('main')
      .locator('.mantine-Card-root, .mantine-Paper-root, .mantine-ActionIcon-root'),
  })

  // The real router: two billed requests.
  await page.getByRole('menuitem', { name: label('routes.create.form.sourceModePlanner') }).click()
  const canvas = page.locator('canvas.maplibregl-canvas').first()
  await canvas.waitFor()
  await settled(page)
  const { width, height } = (await canvas.boundingBox())!
  // From Annecy-le-Vieux to the lake, then along the east shore to Veyrier.
  for (const [i, [x, y]] of [
    [0.52, 0.25],
    [0.55, 0.48],
    [0.77, 0.8],
  ].entries()) {
    await canvas.click({ position: { x: x * width, y: y * height } })
    const count = label(i === 0 ? 'planner.pointCount_one' : 'planner.pointCount_other', {
      count: String(i + 1),
    })
    await page.getByText(count, { exact: true }).first().waitFor()
    await settled(page)
  }
  // The magnifier follows the pointer: it would stay where the last click was. Told from the map
  // itself, which has the same buttons, by letting the pointer through.
  const magnifier = page
    .locator('div[style*="pointer-events: none"]')
    .filter({ has: page.getByRole('button', { name: label('map.zoomIn') }) })
    .filter({ has: page.locator('canvas') })
  await shot('add-route-draw', {
    region: [
      page.getByRole('button', { name: label('routes.create.form.sourceModePlanner') }),
      canvas,
    ],
    hide: magnifier,
  })
})

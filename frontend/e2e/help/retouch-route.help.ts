import { routePath } from '../support/routes'
import { test } from './capture'
import { recordRoutes } from './content'
import { retouchTargetKm } from './retouch'

/** The captures of « Retoucher un parcours » (content/retouch-route.*.md): proposals from retouch.ts. */
test('retouch-route', async ({ page, club, label, signInAs, shot, openMenu }) => {
  const julien = await signInAs('julien')
  // The figures the answers show are the routes' own, as the stack stored them.
  await recordRoutes(julien, club.team, club.routes, ['lac', 'forclaz'])
  await page.goto(routePath(club.team, club.routes.lac))
  const menu = await openMenu()
  await menu.getByRole('menuitem', { name: label('routeRetouch.resize.action') }).click()
  const dialog = page.getByRole('dialog')
  const target = dialog.getByRole('textbox', { name: label('routeRetouch.resize.label') })
  await target.fill(String(retouchTargetKm()))
  const propose = dialog.getByRole('button', { name: label('routeRetouch.submit'), exact: true })
  await propose.click()
  const proposal = dialog
    .getByText(label('routeRetouch.card.title', { index: '1' }), { exact: true })
    .locator('xpath=ancestor::*[contains(@class, "Paper") or contains(@class, "Card")][1]')
  await proposal.waitFor()
  const map = dialog.locator('canvas.maplibregl-canvas')
  await shot('retouch-route-resize', {
    region: dialog,
    highlight: [target, propose],
    isolate: true,
    padding: 16,
  })
  // The legend names « Tracé actuel », « Gardé » and « Nouveau tronçon »: open for the picture.
  const legend = dialog.getByRole('button', { name: label('map.legend.title'), exact: true })
  if ((await legend.count()) > 0 && (await legend.getAttribute('aria-pressed')) !== 'true') {
    await legend.click()
  }
  await shot('retouch-route-proposals', {
    region: [proposal, map, dialog.getByRole('button', { name: label('routeRetouch.more') })],
    highlight: proposal,
  })
})

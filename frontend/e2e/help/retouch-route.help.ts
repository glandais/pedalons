import { routePath } from '../support/routes'
import { test } from './capture'

/** The captures of « Retoucher un parcours » (content/retouch-route.*.md): proposals from retouch.ts. */
test('retouch-route', async ({ page, club, label, signInAs, shot, openMenu }) => {
  await signInAs('julien')
  await page.goto(routePath(club.team, club.routes.lac))
  const menu = await openMenu()
  await menu.getByRole('menuitem', { name: label('routeRetouch.resize.action') }).click()
  const dialog = page.getByRole('dialog')
  const target = dialog.getByRole('textbox', { name: label('routeRetouch.resize.label') })
  await target.fill('55')
  const propose = dialog.getByRole('button', { name: label('routeRetouch.submit'), exact: true })
  await propose.click()
  const proposal = dialog
    .getByText(label('routeRetouch.card.title', { index: '1' }), { exact: true })
    .locator('xpath=ancestor::*[contains(@class, "Paper") or contains(@class, "Card")][1]')
  await proposal.waitFor()
  const map = dialog.locator('canvas.maplibregl-canvas')
  await shot('retouch-route-resize', { region: dialog, highlight: [target, propose] })
  await shot('retouch-route-proposals', {
    region: [proposal, map, dialog.getByRole('button', { name: label('routeRetouch.more') })],
    highlight: proposal,
  })
})

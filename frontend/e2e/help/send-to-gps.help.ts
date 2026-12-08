import { routePath } from '../support/routes'
import { test } from './capture'

/** The captures of « Envoyer un parcours vers un compteur » (content/send-to-gps.*.md). */
test('send-to-gps', async ({ page, club, label, signInAs, shot }) => {
  await signInAs('viewer')

  await page.goto('/profil/appareils')
  const connect = page.getByRole('button', { name: label('gps.connect'), exact: true }).first()
  await connect.waitFor()
  await shot('send-to-gps-services', {
    region: page.locator('.mantine-Paper-root').filter({ has: connect }).first(),
    highlight: [connect, page.getByText(label('gps.autoSync.label'))],
  })

  await page.goto(routePath(club.team, club.routes.lac))
  const gps = page
    .getByRole('main')
    .getByRole('button', { name: label('routes.gps.button') })
    .first()
  await shot('send-to-gps-button', {
    region: page.getByRole('main').locator('header'),
    highlight: gps,
  })

  await gps.click()
  const menu = page.getByRole('menu')
  await menu.waitFor()
  await shot('send-to-gps-menu', { region: [gps, menu], highlight: gps })
})

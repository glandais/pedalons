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
    // The switch with its label and hint, not the label alone.
    highlight: [
      connect,
      page
        .locator('.mantine-Switch-root')
        .filter({ hasText: label('gps.autoSync.label') })
        .first(),
    ],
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
  // The whole row of buttons beside GPS: « Partager » or « Modifier une copie » is not cut.
  await shot('send-to-gps-menu', {
    region: [page.getByRole('main').locator('header'), menu],
    highlight: gps,
  })
})

import { test } from './capture'

/** The captures of « Exporter ses données ou supprimer son compte » (content/data-account.*.md). */
test('data-account', async ({ page, label, signInAs, shot }) => {
  await signInAs('viewer')
  await page.goto('/profil/vie-privee')
  const request = page.getByRole('button', { name: label('profile.dataExport.requestButton') })
  await request.waitFor()
  await shot('data-account-export', {
    region: page.locator('.mantine-Paper-root').filter({ has: request }).last(),
    highlight: request,
  })

  await page.goto('/profil/compte')
  const remove = page.getByRole('button', {
    name: label('profile.account.dangerZone.deleteButton'),
  })
  await remove.waitFor()
  await shot('data-account-delete', {
    region: page.locator('.mantine-Paper-root').filter({ has: remove }).last(),
    highlight: remove,
  })
})

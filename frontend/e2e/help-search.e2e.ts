import { expect, test } from './support/fixtures'
import { pageHydrated } from './support/ui'

/**
 * The help centre's search (docs/LEDGER_*.md WEB-370): in the browser, no API. A query in the box
 * is `?q=` in the address; a result that names a section opens its page on that section, the
 * heading under the pinned header rather than hidden by it.
 */
test('a query finds a section, and its result opens the page on that heading', async ({ page }) => {
  await page.goto('/aide')
  await pageHydrated(page)

  await page.getByRole('searchbox', { name: "Rechercher dans l'aide" }).fill('mot de passe oublié')
  await expect(page).toHaveURL(/\/aide\?q=mot\+de\+passe\+oubli/)
  const result = page.getByRole('link', { name: /Retrouver un mot de passe oublié/ }).first()
  await expect(result).toBeVisible()
  await expect(page.getByRole('status')).toContainText('résultat')

  await result.click()
  await expect(page).toHaveURL(/\/aide\/[a-z-]+#section-retrouver-un-mot-de-passe-oublie$/)
  const heading = page.getByRole('heading', { name: 'Retrouver un mot de passe oublié' })
  await expect(heading).toBeInViewport()
  // Not under the header: its top is below the header's bottom
  const header = await page.locator('header').first().boundingBox()
  const top = (await heading.boundingBox())!.y
  expect(top).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0) - 1)
})

test('a link to the search opens the results from the server', async ({ page }) => {
  await page.goto('/aide?q=karoo')
  await expect(page.getByRole('searchbox', { name: "Rechercher dans l'aide" })).toHaveValue('karoo')
  await expect(page.getByRole('status')).toContainText('résultat')
  await expect(page.getByRole('heading', { name: 'Premiers pas' })).toHaveCount(0)

  await page.getByRole('searchbox', { name: "Rechercher dans l'aide" }).fill('zzzzqqqq')
  await expect(page.getByRole('heading', { name: /Aucun résultat pour/ })).toBeVisible()
  await page.getByRole('button', { name: 'Effacer la recherche' }).last().click()
  await expect(page.getByRole('heading', { name: 'Premiers pas' })).toBeVisible()
  await expect(page).not.toHaveURL(/q=/)
})

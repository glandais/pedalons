import type { Page } from '@playwright/test'
import { expect, test } from './support/fixtures'

/**
 * A press on a button of the server markup before React has adopted it (docs/LEDGER_*.md WEB-36):
 * held by the inline script of index.html, pressed again by HydrationMarker once hydration is
 * committed. The scripts are held back here, so the window is as long as the test needs.
 */

/** Opens `path` with every script of the app held back; `release` lets them go. */
async function openBeforeScripts(page: Page, path: string) {
  let release = () => {}
  const released = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/assets/*.js', async (route) => {
    await released
    await route.continue()
  })
  await page.goto(path, { waitUntil: 'commit' })
  return {
    release: async () => {
      release()
      await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true')
    },
  }
}

const burger = (page: Page) => page.getByRole('button', { name: 'Ouvrir le menu' })
const closeBurger = (page: Page) => page.getByRole('button', { name: 'Fermer le menu' })

test('a tap on the menu button before hydration opens the menu once it is done', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the burger is the phone layout')
  const scripts = await openBeforeScripts(page, '/')
  await burger(page).tap()
  await expect(burger(page)).toBeVisible()
  await scripts.release()
  await expect(closeBurger(page).first()).toBeVisible()
})

test('two taps before hydration are one: the menu does not open and close', async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, 'the burger is the phone layout')
  const scripts = await openBeforeScripts(page, '/')
  await burger(page).tap()
  await burger(page).tap()
  await scripts.release()
  await expect(closeBurger(page).first()).toBeVisible()
})

// Natively, the sign-in form would be a GET: the address and the password in the URL, the history
// and the server's logs.
test('a form sent before hydration is not submitted by the browser', async ({ page }) => {
  const scripts = await openBeforeScripts(page, '/connexion')
  const url = page.url()
  await page.locator('input[name="password"]').fill('not-in-the-url')
  await page.locator('form button[type="submit"]').first().click()
  await scripts.release()
  expect(page.url()).toBe(url)
})

test('a link pressed before hydration is followed by the browser', async ({ page }) => {
  await openBeforeScripts(page, '/connexion')
  const link = page.locator('a[href="/mot-de-passe-oublie"], a[href="/"]').first()
  const href = await link.getAttribute('href')
  await link.click({ noWaitAfter: true })
  await page.waitForURL((url) => url.pathname === href, { waitUntil: 'commit' })
})

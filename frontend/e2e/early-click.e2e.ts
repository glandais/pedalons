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

// What a person types, or ticks, in the server markup is theirs: React hydrates a controlled field on
// its own empty state and says nothing of it (docs/LEDGER_*.md WEB-374).
test('what is typed before hydration is kept, and sent', async ({ page }) => {
  let sent: unknown
  await page.route('**/api/auth/login', async (route) => {
    sent = route.request().postDataJSON()
    await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
  })
  const scripts = await openBeforeScripts(page, '/connexion')
  const email = page.locator('input[name="email"]')
  const password = page.locator('input[name="password"]')
  await email.pressSequentially('tape-trop-tot@e2e.test')
  await password.pressSequentially('un-mot-de-passe')
  await scripts.release()
  await expect(email).toHaveValue('tape-trop-tot@e2e.test')
  await expect(password).toHaveValue('un-mot-de-passe')
  await password.press('Enter')
  await expect
    .poll(() => sent)
    .toMatchObject({
      email: 'tape-trop-tot@e2e.test',
      password: 'un-mot-de-passe',
    })
})

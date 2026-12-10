import type { Page } from '@playwright/test'
import { expect, test, unique } from './support/fixtures'
import { hydrated, pageHydrated } from './support/ui'

/**
 * « Signaler un problème » and the automatic error reports without a session (docs/LEDGER_*.md
 * ISSUE-5), from the login page: whoever cannot sign in is who needs them most.
 *
 * GitHub is not involved: the stack configures no repository, so what is sent stays in the
 * database. The per-address limits are raised in docker-compose.e2e.yml.
 */

const FEEDBACK = '/api/feedback'
const ERRORS = '/api/feedback/errors'

interface Sent {
  kind?: string
  message?: string
  context: Record<string, unknown>
  logs?: { source: string }[]
}

async function openForm(page: Page) {
  await page.goto('/connexion')
  const link = page.getByRole('button', { name: 'Signaler un problème', exact: true })
  await hydrated(link)
  await link.click()
  const dialog = page.getByRole('dialog', { name: 'Signaler un problème' })
  await expect(dialog).toBeVisible()
  return dialog
}

/** Lets an error of the site's own code go unhandled. */
async function failInOurCode(page: Page, message: string) {
  await page.evaluate((text) => {
    const error = new TypeError(text)
    error.stack = `TypeError: ${text}\n    at Xe (${window.location.origin}/assets/LoginPage-Bx1_aZ9q.js:1:2345)`
    void Promise.reject(error)
  }, message)
}

/** Nothing that identifies: no time zone, no user agent in full, failed API calls only. */
function expectNothingPersonal({ context, logs }: Sent) {
  expect(Object.keys(context).sort()).toEqual([
    'appVersion',
    'locale',
    'platform',
    'route',
    'userAgent',
  ])
  expect(context.userAgent).toMatch(/^Chrome \d+ · \w+$/)
  expect(context.route).toBe('/connexion')
  expect((logs ?? []).every((entry) => entry.source === 'http')).toBe(true)
}

test('a visitor reports a problem from the login page', async ({ page }) => {
  const dialog = await openForm(page)
  const message = dialog.getByLabel("Que s'est-il passé ?", { exact: true })

  // Nothing is attached that would speak for them: the message is required.
  await dialog.getByRole('button', { name: 'Envoyer' }).click()
  await expect(dialog.getByText('Décrivez le problème en quelques mots')).toBeVisible()

  const words = unique('Impossible de me connecter')
  await message.fill(words)
  const responded = page.waitForResponse((r) => new URL(r.url()).pathname === FEEDBACK)
  await dialog.getByRole('button', { name: 'Envoyer' }).click()
  const response = await responded
  expect(response.status()).toBe(204)
  const sent = response.request().postDataJSON() as Sent
  expect(sent.message).toBe(words)
  expectNothingPersonal(sent)

  await expect(page.getByText('Merci ! Votre signalement')).toBeVisible()
  await expect(dialog).toBeHidden()
})

test('past the limit, the draft is kept', async ({ page }) => {
  await page.route(`**${FEEDBACK}`, (route) =>
    route.fulfill({
      status: 429,
      headers: { 'Retry-After': '1200' },
      json: { code: 'FEEDBACK_RATE_LIMITED', message: 'Too many requests' },
    })
  )
  const dialog = await openForm(page)
  const message = dialog.getByLabel("Que s'est-il passé ?", { exact: true })
  await message.fill('Impossible de me connecter')
  await dialog.getByRole('button', { name: 'Envoyer' }).click()

  await expect(dialog.getByText('Réessayez dans 20 minutes')).toBeVisible()
  await expect(message).toHaveValue('Impossible de me connecter')
})

test("a visitor's unhandled error is reported, unless they opted out", async ({ page }) => {
  const reported: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === ERRORS) {
      reported.push((request.postDataJSON() as { error: { message: string } }).error.message)
    }
  })

  await page.goto('/connexion')
  await pageHydrated(page)
  const first = unique('boom')
  const responded = page.waitForResponse((r) => new URL(r.url()).pathname === ERRORS)
  await failInOurCode(page, first)
  const response = await responded
  expect(response.status()).toBe(204)
  expectNothingPersonal(response.request().postDataJSON() as Sent)

  await page.goto('/confidentialite')
  await pageHydrated(page)
  // The switch's input is visually hidden behind its track: the label is what one clicks.
  const preference = page.getByRole('switch', { name: "Rapports d'erreur", exact: true })
  await expect(preference).toBeChecked()
  await page.getByText("Rapports d'erreur", { exact: true }).click()
  await expect(preference).not.toBeChecked()

  await page.goto('/connexion')
  await pageHydrated(page)
  await failInOurCode(page, unique('silence'))
  await page.waitForTimeout(500) // an absence: time for a request that must not leave
  expect(reported).toEqual([first])
})

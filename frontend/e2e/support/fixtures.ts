import { readFileSync } from 'node:fs'
import { test as base, type BrowserContext } from '@playwright/test'
import { storageStateOf } from './api'
import { loginAs } from './data'
import { seedPath, type Role } from './stack'

/** What global-setup seeded — see e2e/global-setup.ts. */
export interface Seed {
  admin: { email: string; displayName: string; password: string }
  rider: { email: string; displayName: string; password: string }
  team: { slug: string; name: string }
}

/**
 * The change stream (`GET /api/me/changes`, ledger `WEB-248`) is a request that never ends: with it
 * open, a signed-in page never reaches Playwright's « networkidle », which `pageHydrated` and other
 * waits rely on. Off by default: the server's answer is replaced by « full, come back in an hour »
 * (503 + Retry-After), so the client waits instead of retrying, in the default context as in every
 * context a test opens itself. `test.use({ changeStream: true })` lets it through, for the specs
 * about the stream itself (change-stream.e2e.ts).
 */
async function holdChangeStream(context: BrowserContext) {
  await context.route('**/api/me/changes', (route) =>
    route.fulfill({ status: 503, headers: { 'Retry-After': '3600' }, body: '' })
  )
}

/**
 * The ride form is the sheet by default since 2026-12-09 (docs/LEDGER_*.md WEB-256).
 * `test.use({ previousRideForm: true })` keeps the previous one, as a browser that went back to it
 * does (localStorage `pedalons-ride-sheet` at `0`), for the specs written against it until it goes.
 * Only the default context: a context a test opens itself starts on the sheet.
 */
async function keepPreviousRideForm(context: BrowserContext) {
  await context.addInitScript(() => localStorage.setItem('pedalons-ride-sheet', '0'))
}

export const test = base.extend<
  { seed: Seed; changeStream: boolean; previousRideForm: boolean },
  { changeStreamDefault: boolean }
>({
  // Playwright requires the destructuring; `provide` rather than its usual `use`, which the React
  // hooks lint rule takes for React's use().
  // oxlint-disable-next-line no-empty-pattern
  seed: async ({}, provide) => {
    await provide(JSON.parse(readFileSync(seedPath, 'utf8')) as Seed)
  },
  changeStream: [false, { option: true }],
  previousRideForm: [false, { option: true }],
  // Worker-scoped twin of the option, so the browser below (a worker fixture) can read it.
  changeStreamDefault: [false, { option: true, scope: 'worker' }],
  context: async ({ context, changeStream, previousRideForm }, provide) => {
    if (!changeStream) await holdChangeStream(context)
    if (previousRideForm) await keepPreviousRideForm(context)
    await provide(context)
  },
  browser: [
    async ({ browser, changeStreamDefault }, provide) => {
      if (changeStreamDefault) {
        await provide(browser)
        return
      }
      // The contexts a test opens itself (a visitor, a second member) hold the stream too.
      const newContext = browser.newContext.bind(browser)
      browser.newContext = async (options) => {
        const context = await newContext(options)
        await holdChangeStream(context)
        return context
      }
      await provide(browser)
    },
    { scope: 'worker' },
  ],
})

export { expect } from '@playwright/test'

let counter = 0

/**
 * A name no other test — nor another run against the same stack — will produce: the suite is fully
 * parallel, over two projects, and the database outlives a run.
 */
export function unique(label: string): string {
  const { project, workerIndex } = base.info()
  counter += 1
  return `${label} ${project.name}-${workerIndex}-${counter}-${Date.now().toString(36)}`
}

/**
 * `test.use(as('rider'))` — the tests of that block start signed in as that role, each context with
 * a session of its own: the refresh token rotates (docs/LEDGER_*.md SEC-27), so one saved session
 * shared by every test would get all but one of them refused once two of them refreshed it
 * (docs/LEDGER_*.md API-94).
 */
export const as = (role: Role) => ({
  storageState: async (
    // Playwright requires the destructuring (see `seed` above).
    // oxlint-disable-next-line no-empty-pattern
    {},
    provide: (state: ReturnType<typeof storageStateOf>) => Promise<void>
  ) => {
    await provide(storageStateOf((await loginAs(role)).refreshToken))
  },
})

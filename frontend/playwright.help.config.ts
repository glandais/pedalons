import { defineConfig, devices } from '@playwright/test'
import base from './playwright.config'

/**
 * The help centre's captures of the site (`node scripts/help-captures.mjs site`), not a test: the
 * suite never picks `*.help.ts` up. One worker and one language after the other: both clubs share
 * their admin, whose language each scenario sets. See e2e/help/README.md.
 */
const desktop = {
  ...devices['Desktop Chrome'],
  // The content column at its full width, and no wider: what is cropped stays readable on the page.
  viewport: { width: 1120, height: 900 },
  deviceScaleFactor: 2,
  reducedMotion: 'reduce' as const,
  // The whole browser, not the headless shell: the shell draws a native time field in English
  // (« 08:30 AM ») whatever the locale, the browser in the system's language.
  channel: 'chromium',
}

export default defineConfig({
  ...base,
  testMatch: '**/*.help.ts',
  globalSetup: undefined,
  outputDir: './e2e/.results-help',
  reporter: 'list',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  projects: [
    { name: 'fr', use: { ...desktop, locale: 'fr-FR' } },
    { name: 'en', use: { ...desktop, locale: 'en-GB' } },
  ],
})

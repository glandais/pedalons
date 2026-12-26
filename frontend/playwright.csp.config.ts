import { defineConfig, devices } from '@playwright/test'
import { API, API_PORT, SITE, SITE_PORT } from './e2e/csp/ports'

/**
 * The CSP check (`pnpm e2e:csp`, docs/LEDGER_*.md SEC-40): the production build, served by the real
 * `server.js` with `CSP_MODE=enforce`, over a fake API — no stack, no network. Its own config, not the
 * suite's extended: that one seeds the e2e stack. The suite never picks `*.csp.ts` up.
 * See e2e/README.md « The CSP check ».
 */
export default defineConfig({
  testDir: './e2e/csp',
  testMatch: '**/*.csp.ts',
  outputDir: './e2e/.results-csp',
  forbidOnly: !!process.env.CI,
  // One at a time: the fake API keeps the calls it did not know for the running test.
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: SITE,
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/csp/fake-api.ts',
      url: `${API}/_fake/health`,
      // Never a server left behind: it could serve another build, or another policy.
      reuseExistingServer: false,
    },
    {
      command: 'node server.js',
      url: `${SITE}/health`,
      reuseExistingServer: false,
      env: {
        NODE_ENV: 'production',
        PORT: String(SITE_PORT),
        API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
        CSP_MODE: 'enforce',
        // Emptied: a host allowed by the workstation's environment would hide a violation.
        CSP_CONNECT_SRC_EXTRA: '',
      },
    },
  ],
})

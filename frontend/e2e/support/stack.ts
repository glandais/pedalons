import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseEnv } from 'node:util'

/**
 * Where the e2e stack answers, read from the same `.env.e2e` scripts/e2e.sh starts it from, so the
 * ports are written down once. E2E_BASE_URL / E2E_MAILPIT_URL / E2E_FAKE_GITHUB_URL override them
 * (e.g. `pnpm dev`).
 */
const env = parseEnv(
  readFileSync(fileURLToPath(new URL('../../../.env.e2e', import.meta.url)), 'utf8')
)

function required(key: string): string {
  const value = env[key]
  if (!value) throw new Error(`.env.e2e: ${key} is not set`)
  return value
}

export const stack = {
  baseURL: process.env.E2E_BASE_URL ?? `http://localhost:${required('HTTP_PORT')}`,
  mailpitURL: process.env.E2E_MAILPIT_URL ?? `http://localhost:${required('E2E_MAILPIT_PORT')}`,
  fakeGithubURL:
    process.env.E2E_FAKE_GITHUB_URL ?? `http://localhost:${required('E2E_FAKE_GITHUB_PORT')}`,
  adminEmail: required('PEDALONS_BOOTSTRAP_ADMIN_EMAIL'),
}

const authDir = fileURLToPath(new URL('../.auth/', import.meta.url))

export type Role = 'admin' | 'rider'

/**
 * The session cookie's name on the stack, which runs with Secure on (docs/LEDGER_*.md SEC-61): the
 * `__Host-` prefix keeps a neighbouring subdomain from planting it. Not the OAuth grant type or JSON
 * field also called `refresh_token`. The plain name is only read, for the transition, by the
 * backend, and cleared whenever a session is issued.
 */
export const SESSION_COOKIE = '__Host-refresh_token'

/** The cookie name this one replaced, still read on the main host for the 30 days of the transition. */
export const OLD_SESSION_COOKIE = 'refresh_token'

/** Saved browser session of a role: the refresh_token cookie, written by global-setup. */
export const storageStatePath = (role: Role) => `${authDir}${role}.json`

/** What global-setup seeded, for the tests to find it. */
export const seedPath = `${authDir}seed.json`
export { authDir }

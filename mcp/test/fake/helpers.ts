import { mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { CredentialStore } from '../../src/auth/store.js'
import type { Config } from '../../src/config.js'
import { silentLogger } from '../../src/log.js'
import { FakePedalons } from './pedalons.js'

export async function tempDir(): Promise<string> {
  return mkdtemp(path.join(tmpdir(), 'pedalons-mcp-'))
}

export async function makeEnv(overrides: Partial<Config> = {}) {
  const fake = new FakePedalons()
  const dir = await tempDir()
  const config: Config = {
    url: fake.issuer,
    configDir: dir,
    noBrowser: false,
    noKeyring: true,
    maxResultChars: 60_000,
    apiTimeoutMs: null,
    logLevel: 'error',
    fetch: fake.fetch,
    ...overrides,
  }
  const store = new CredentialStore(dir, { noKeyring: true })
  return { fake, config, store, dir, log: silentLogger }
}

/**
 * Plays the browser: asks the fake authorization endpoint, follows its 302 to the real loopback
 * listener of the login flow. `tamper` edits the callback URL (wrong state, missing iss...);
 * `onPage` gets the page the browser ends on.
 */
export function browserStub(
  fake: FakePedalons,
  tamper: (url: URL) => void = () => {},
  onPage: (response: Response) => void = () => {},
  language = 'fr-FR,fr;q=0.9,en;q=0.8'
) {
  return (url: string): void => {
    void (async () => {
      const redirect = await fake.fetch(url, { redirect: 'manual' })
      const location = new URL(redirect.headers.get('location')!)
      tamper(location)
      await fetch(location, { headers: { 'Accept-Language': language } }).then(onPage, () => {})
    })()
  }
}

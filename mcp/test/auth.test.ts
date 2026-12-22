import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { pickLanguage } from '../src/auth/callbackPage.js'
import { discover, DiscoveryError } from '../src/auth/discovery.js'
import { runLogin, LoginError } from '../src/auth/login.js'
import { CredentialStore } from '../src/auth/store.js'
import { NotSignedIn, TokenManager } from '../src/auth/tokens.js'
import { browserStub, makeEnv, tempDir } from './fake/helpers.js'

describe('discovery', () => {
  it('reads the metadata of the instance', async () => {
    const { fake } = await makeEnv()
    const metadata = await discover(fake.issuer, fake.fetch)
    expect(metadata.token_endpoint).toBe('http://pedalons.test/api/oauth/token')
  })

  it('refuses an issuer that is not the one asked for', async () => {
    const { fake } = await makeEnv()
    fake.issuerOverride = 'http://evil.test'
    await expect(discover(fake.issuer, fake.fetch)).rejects.toThrow(DiscoveryError)
  })

  it('refuses an endpoint on another origin', async () => {
    const { fake } = await makeEnv()
    const patched: typeof fetch = async (input, init) => {
      const response = await fake.fetch(input, init)
      const body = await response.json()
      return Response.json({ ...body, token_endpoint: 'http://evil.test/token' })
    }
    await expect(discover(fake.issuer, patched)).rejects.toThrow(/origin/)
  })
})

describe('login flow', () => {
  const run = async (
    env: Awaited<ReturnType<typeof makeEnv>>,
    open: (u: string) => void,
    scope = 'read',
    timeoutMs?: number
  ) =>
    runLogin({
      config: env.config,
      metadata: await discover(env.config.url, env.fake.fetch),
      scope,
      announce: () => {},
      open,
      timeoutMs,
    })

  it('goes through the browser, PKCE and the loopback to a token set', async () => {
    const env = await makeEnv()
    const tokens = await run(env, browserStub(env.fake))
    expect(tokens.accessToken).toMatch(/^at-/)
    expect(tokens.scope).toBe('openid profile read')
  })

  it('asks the ladder scope and gets it closed upwards', async () => {
    const env = await makeEnv()
    const tokens = await run(env, browserStub(env.fake), 'content')
    expect(tokens.scope).toBe('openid profile read participate content')
  })

  it('refuses a state that does not match', async () => {
    const env = await makeEnv()
    await expect(
      run(
        env,
        browserStub(env.fake, (u) => u.searchParams.set('state', 'forged'))
      )
    ).rejects.toThrow(LoginError)
  })

  it('refuses a missing or wrong iss', async () => {
    const env = await makeEnv()
    await expect(
      run(
        env,
        browserStub(env.fake, (u) => u.searchParams.delete('iss'))
      )
    ).rejects.toThrow(/issuer/)
    await expect(
      run(
        env,
        browserStub(env.fake, (u) => u.searchParams.set('iss', 'http://evil.test'))
      )
    ).rejects.toThrow(/issuer/)
  })

  it('refuses an error answer without echoing its description', async () => {
    const env = await makeEnv()
    const open = browserStub(env.fake, (u) => {
      u.searchParams.delete('code')
      u.searchParams.set('error', 'access_denied')
      u.searchParams.set('error_description', 'SECRET-TEXT')
    })
    const error = await run(env, open).catch((e: Error) => e)
    expect((error as Error).message).toContain('access_denied')
    expect((error as Error).message).not.toContain('SECRET-TEXT')
  })

  describe('the page the browser ends on', () => {
    const signIn = async (tamper?: (u: URL) => void, language?: string) => {
      const env = await makeEnv()
      const page = new Promise<Response>((resolve) => {
        void run(env, browserStub(env.fake, tamper, resolve, language)).catch(() => {})
      })
      const response = await page
      return { response, html: await response.text() }
    }

    it('announces the sign-in, in the language of the browser, and closes itself', async () => {
      const { response, html } = await signIn()
      expect(response.status).toBe(200)
      expect(html).toContain('<html lang="fr">')
      expect(html).toContain('Connexion réussie')
      expect(html).toContain('window.close()')
      const english = await signIn(undefined, 'en-GB,en;q=0.9,fr;q=0.8')
      expect(english.html).toContain("You're signed in")
    })

    it('says the access was refused, and stays open', async () => {
      const { html } = await signIn((u) => {
        u.searchParams.delete('code')
        u.searchParams.set('error', 'access_denied')
        u.searchParams.set('error_description', 'SECRET-TEXT')
      })
      expect(html).toContain('Accès refusé')
      expect(html).not.toContain('SECRET-TEXT')
      expect(html).not.toContain('<script')
    })

    it('never announces a sign-in that fails after the browser came back', async () => {
      const forged = await signIn((u) => u.searchParams.set('state', 'forged'))
      expect(forged.html).toContain('Connexion impossible')
      const exchange = await signIn((u) => u.searchParams.set('code', 'unknown'))
      expect(exchange.html).toContain('Connexion impossible')
    })

    it('cannot be framed and loads nothing', async () => {
      const { response } = await signIn()
      const csp = response.headers.get('content-security-policy')!
      expect(csp).toContain("default-src 'none'")
      expect(csp).toContain("frame-ancestors 'none'")
      expect(response.headers.get('cache-control')).toBe('no-store')
    })

    it('falls back to English', () => {
      expect(pickLanguage(undefined)).toBe('en')
      expect(pickLanguage('de-DE,de;q=0.9')).toBe('en')
      expect(pickLanguage('de-DE,fr;q=0.8,en;q=0.5')).toBe('fr')
    })
  })

  it('times out when the browser never comes back', async () => {
    const env = await makeEnv()
    await expect(run(env, () => {}, 'read', 50)).rejects.toThrow(/Timed out/)
  })
})

describe('credential store', () => {
  it('writes a 0600 file in a 0700 directory when there is no keyring', async () => {
    const dir = path.join(await tempDir(), 'conf')
    const store = new CredentialStore(dir, { noKeyring: true })
    expect(await store.save('https://pedalons.fr', 'rt-1', 'openid read')).toBe('file')
    expect((await stat(path.join(dir, 'credentials.json'))).mode & 0o777).toBe(0o600)
    expect((await stat(dir)).mode & 0o777).toBe(0o700)
    expect(await store.load('https://pedalons.fr')).toEqual({
      refreshToken: 'rt-1',
      scope: 'openid read',
      storage: 'file',
    })
    await store.clear('https://pedalons.fr')
    expect(await store.load('https://pedalons.fr')).toBeNull()
  })

  it('keeps the token in the keyring and none in the file', async () => {
    const dir = await tempDir()
    const secrets = new Map<string, string>()
    const keyring = (service: string, account: string) => ({
      getPassword: () => secrets.get(`${service}/${account}`) ?? null,
      setPassword: (p: string) => void secrets.set(`${service}/${account}`, p),
      deletePassword: () => secrets.delete(`${service}/${account}`),
    })
    const store = new CredentialStore(dir, { keyring })
    expect(await store.save('i', 'rt-secret', 'read')).toBe('keyring')
    expect(await readFile(path.join(dir, 'credentials.json'), 'utf8')).not.toContain('rt-secret')
    expect((await store.load('i'))?.refreshToken).toBe('rt-secret')
    await store.clear('i')
    expect(secrets.size).toBe(0)
  })

  it('falls back to the file when the keyring throws', async () => {
    const keyring = () => ({
      getPassword: (): string | null => {
        throw new Error('no secret service')
      },
      setPassword: () => {
        throw new Error('no secret service')
      },
      deletePassword: (): boolean => false,
    })
    const store = new CredentialStore(await tempDir(), { keyring })
    expect(await store.save('i', 'rt', 'read')).toBe('file')
    expect((await store.load('i'))?.refreshToken).toBe('rt')
  })

  it('ignores a corrupt file', async () => {
    const dir = await tempDir()
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'credentials.json'), '{nope')
    expect(await new CredentialStore(dir, { noKeyring: true }).load('i')).toBeNull()
  })
})

describe('token manager', () => {
  const manager = async (env: Awaited<ReturnType<typeof makeEnv>>, extra = {}) =>
    new TokenManager({
      config: env.config,
      store: env.store,
      log: env.log,
      login: async (scope) =>
        runLogin({
          config: env.config,
          metadata: await discover(env.config.url, env.fake.fetch),
          scope,
          announce: () => {},
          open: browserStub(env.fake),
        }),
      ...extra,
    })

  it('signs in on the fly on the first call, then serves from memory', async () => {
    const env = await makeEnv()
    const tokens = await manager(env)
    const first = await tokens.getAccessToken()
    expect(await tokens.getAccessToken()).toBe(first)
    expect((await env.store.load(env.config.url))?.scope).toBe('openid profile read')
  })

  it('renews with single-flight and saves the rotated token before handing out the new one', async () => {
    const env = await makeEnv()
    const tokens = await manager(env)
    await tokens.login('read')
    const before = (await env.store.load(env.config.url))!.refreshToken
    env.fake.expireAccessTokens()
    const fresh = new TokenManager({ config: env.config, store: env.store, log: env.log })
    const [a, b, c] = await Promise.all([
      fresh.getAccessToken(),
      fresh.getAccessToken(),
      fresh.getAccessToken(),
    ])
    expect(new Set([a, b, c]).size).toBe(1)
    expect(env.fake.calls.filter((x) => x.path === '/api/oauth/token')).toHaveLength(2) // login + one renewal
    expect((await env.store.load(env.config.url))!.refreshToken).not.toBe(before)
  })

  it('rereads the store on invalid_grant (another process rotated the token)', async () => {
    const env = await makeEnv()
    const a = await manager(env)
    await a.login('read')
    const stale = (await env.store.load(env.config.url))!.refreshToken
    // Another process renews: the stale token is spent, the store holds the new one.
    const other = new TokenManager({ config: env.config, store: env.store, log: env.log })
    await other.refreshAfterUnauthorized()
    const mine = new TokenManager({
      config: env.config,
      store: {
        load: (() => {
          let n = 0
          return async (i: string) =>
            n++ === 0
              ? { refreshToken: stale, scope: 'r', storage: 'file' as const }
              : env.store.load(i)
        })(),
        save: env.store.save.bind(env.store),
      } as unknown as CredentialStore,
      log: env.log,
    })
    expect(await mine.getAccessToken()).toMatch(/^at-/)
  })

  it('keeps the refresh token held when a renewal within the grace gives none', async () => {
    const env = await makeEnv()
    await (await manager(env)).login('read')
    const before = await env.store.load(env.config.url)
    env.fake.graceNextRefresh = true
    const fresh = new TokenManager({ config: env.config, store: env.store, log: env.log })
    const token = await fresh.getAccessToken()
    expect(token).toMatch(/^at-/)
    expect(await fresh.getAccessToken()).toBe(token)
    expect(await env.store.load(env.config.url)).toEqual(before)
  })

  it('still requires a refresh_token at the code exchange', async () => {
    const env = await makeEnv()
    const stripped: typeof fetch = async (input, init) => {
      const response = await env.fake.fetch(input, init)
      if (!String(input).endsWith('/api/oauth/token')) return response
      const { refresh_token: _, ...body } = await response.json()
      return Response.json(body)
    }
    await expect(
      runLogin({
        config: { ...env.config, fetch: stripped },
        metadata: await discover(env.config.url, env.fake.fetch),
        scope: 'read',
        announce: () => {},
        open: browserStub(env.fake),
      })
    ).rejects.toThrow(/invalid_response/)
  })

  it('says to sign in again when the refresh token is gone', async () => {
    const env = await makeEnv()
    await env.store.save(env.config.url, 'rt-unknown', 'openid profile read')
    const tokens = new TokenManager({ config: env.config, store: env.store, log: env.log })
    await expect(tokens.getAccessToken()).rejects.toThrow(NotSignedIn)
  })

  it('tells the person to finish in the browser when the on-the-fly sign-in takes too long', async () => {
    const env = await makeEnv()
    const tokens = new TokenManager({
      config: env.config,
      store: env.store,
      log: env.log,
      onTheFlyWaitMs: 20,
      login: () => new Promise(() => {}),
    })
    await expect(tokens.getAccessToken()).rejects.toThrow(/Finish signing in/)
  })

  it('keeps the sign-in and says not to insist when the person refuses a wider scope', async () => {
    const env = await makeEnv()
    await (await manager(env)).login('read')
    const before = await env.store.load(env.config.url)
    const tokens = await manager(env, {
      login: () => Promise.reject(new LoginError('Sign-in refused by Pedalons (access_denied)')),
    })
    await expect(tokens.getAccessToken('content')).rejects.toThrow(/access_denied.*Do not retry/)
    expect(await env.store.load(env.config.url)).toEqual(before)
    expect(await tokens.getAccessToken('read')).toMatch(/^at-/)
  })

  it('does not take a narrower sign-in under way for the one it needs', async () => {
    const env = await makeEnv()
    const tokens = await manager(env, { login: () => new Promise(() => {}), onTheFlyWaitMs: 20 })
    const first = tokens.getAccessToken('read').catch((e: Error) => e.message)
    await new Promise((r) => setTimeout(r, 5))
    await expect(tokens.getAccessToken('content')).rejects.toThrow(/Finish it first/)
    expect(await first).toContain('access asked: read')
  })

  it('logout revokes the refresh token and forgets it', async () => {
    const env = await makeEnv()
    const tokens = await manager(env)
    await tokens.login('read')
    const rt = (await env.store.load(env.config.url))!.refreshToken
    expect(await tokens.logout()).toBe(true)
    expect(env.fake.revoked).toEqual([rt])
    expect(await env.store.load(env.config.url)).toBeNull()
  })
})

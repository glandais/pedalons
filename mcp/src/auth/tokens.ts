import { CLIENT_ID, type Config } from '../config.js'
import type { Logger } from '../log.js'
import type { TokenProvider } from '../tools/invoke.js'
import { discover, type AuthServerMetadata } from './discovery.js'
import { runLogin } from './login.js'
import { OAuthError, postToken, revoke, type TokenSet } from './oauth.js'
import type { CredentialStore } from './store.js'

/** Renew when the access token has less than this left. */
const SKEW_MS = 60_000
/** How long a tool call waits for a sign-in started by that call. */
const ON_THE_FLY_WAIT_MS = 45_000

export class NotSignedIn extends Error {
  constructor(message = 'Not signed in to Pedalons. Run `npx @glandais/pedalons-mcp login`.') {
    super(message)
  }
}

export interface TokenManagerOptions {
  config: Config
  store: CredentialStore
  log: Logger
  /** Ladder scope a sign-in started by a tool call asks for. */
  defaultScope?: string
  /** Replaces the browser flow (tests). */
  login?: (scope: string) => Promise<TokenSet>
  onTheFlyWaitMs?: number
}

export class TokenManager implements TokenProvider {
  private metadata: AuthServerMetadata | null = null
  private access: { token: string; expiresAt: number } | null = null
  private refreshing: Promise<string> | null = null
  private signingIn: Promise<string> | null = null
  private grantedScope: string | null = null
  private scopeListeners: Array<(scope: string) => void> = []

  constructor(private readonly options: TokenManagerOptions) {}

  private get issuer(): string {
    return this.options.config.url
  }

  async getMetadata(): Promise<AuthServerMetadata> {
    return (this.metadata ??= await discover(this.issuer, this.options.config.fetch))
  }

  /** Called with the new scope string each time a sign-in is accepted (stdio lists the tools it covers). */
  onScopeChange(listener: (scope: string) => void): void {
    this.scopeListeners.push(listener)
  }

  /** The scope string saved at sign-in, or null when nobody is signed in. */
  async storedScope(): Promise<string | null> {
    return this.grantedScope ?? (await this.options.store.load(this.issuer))?.scope ?? null
  }

  async getAccessToken(): Promise<string> {
    if (this.access && this.access.expiresAt - Date.now() > SKEW_MS) return this.access.token
    const credential = await this.options.store.load(this.issuer)
    if (!credential) return this.signInOnTheFly()
    return this.refresh(credential.refreshToken)
  }

  async refreshAfterUnauthorized(): Promise<string | null> {
    this.access = null
    try {
      const credential = await this.options.store.load(this.issuer)
      return credential ? await this.refresh(credential.refreshToken) : null
    } catch {
      return null
    }
  }

  /** Browser flow from the CLI `login` command: waits for the person, saves the result. */
  async login(scope: string): Promise<{ scope: string; storage: 'keyring' | 'file' }> {
    const tokens = await (this.options.login ?? ((s) => this.browserLogin(s)))(scope)
    const storage = await this.accept(tokens)
    return { scope: tokens.scope, storage }
  }

  private async browserLogin(scope: string): Promise<TokenSet> {
    return runLogin({
      config: this.options.config,
      metadata: await this.getMetadata(),
      scope,
    })
  }

  private async accept(tokens: TokenSet): Promise<'keyring' | 'file'> {
    // The new refresh token is saved before the access token is handed out.
    const storage = await this.options.store.save(this.issuer, tokens.refreshToken, tokens.scope)
    this.access = { token: tokens.accessToken, expiresAt: Date.now() + tokens.expiresIn * 1000 }
    this.grantedScope = tokens.scope
    for (const listener of this.scopeListeners) listener(tokens.scope)
    return storage
  }

  private signInOnTheFly(): Promise<string> {
    this.signingIn ??= (async () => {
      const tokens = await (this.options.login ?? ((s) => this.browserLogin(s)))(
        this.options.defaultScope ?? 'read'
      )
      await this.accept(tokens)
      return tokens.accessToken
    })()
    const flow = this.signingIn
    flow.then(
      () => (this.signingIn = null),
      () => (this.signingIn = null)
    )
    let timer: NodeJS.Timeout
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new NotSignedIn('Finish signing in to Pedalons in the browser, then retry.')),
        this.options.onTheFlyWaitMs ?? ON_THE_FLY_WAIT_MS
      )
    })
    flow.catch(() => {})
    return Promise.race([flow, timeout]).finally(() => clearTimeout(timer))
  }

  /** Single-flight: concurrent callers share one renewal. */
  private refresh(refreshToken: string): Promise<string> {
    this.refreshing ??= this.doRefresh(refreshToken).finally(() => (this.refreshing = null))
    return this.refreshing
  }

  private async doRefresh(refreshToken: string): Promise<string> {
    const metadata = await this.getMetadata()
    const exchange = (token: string) =>
      postToken(
        metadata,
        { grant_type: 'refresh_token', refresh_token: token, client_id: CLIENT_ID },
        this.options.config.fetch
      )
    let tokens: TokenSet
    try {
      tokens = await exchange(refreshToken)
    } catch (error) {
      if (!(error instanceof OAuthError) || error.code !== 'invalid_grant') {
        this.options.log.info('refresh-failed', {
          error: error instanceof OAuthError ? error.code : 'network',
        })
        throw error instanceof OAuthError
          ? new NotSignedIn('Pedalons could not renew the sign-in, retry later.')
          : new NotSignedIn('Pedalons is unreachable, retry later.')
      }
      // Another process may have rotated the token meanwhile: read the store once more.
      const latest = await this.options.store.load(this.issuer)
      if (!latest || latest.refreshToken === refreshToken) {
        this.access = null
        throw new NotSignedIn('The Pedalons sign-in ended. Run `npx @glandais/pedalons-mcp login`.')
      }
      try {
        tokens = await exchange(latest.refreshToken)
      } catch {
        this.access = null
        throw new NotSignedIn('The Pedalons sign-in ended. Run `npx @glandais/pedalons-mcp login`.')
      }
    }
    await this.accept({ ...tokens, scope: tokens.scope || this.grantedScope || '' })
    return tokens.accessToken
  }

  async logout(): Promise<boolean> {
    const credential = await this.options.store.load(this.issuer)
    if (credential) {
      try {
        await revoke(
          await this.getMetadata(),
          credential.refreshToken,
          CLIENT_ID,
          this.options.config.fetch
        )
      } catch {
        // the local copy goes anyway
      }
    }
    await this.options.store.clear(this.issuer)
    this.access = null
    this.grantedScope = null
    return credential !== null
  }

  /** The `name` claim of userinfo, for `status`; null when it cannot be read. */
  async userName(): Promise<string | null> {
    try {
      const metadata = await this.getMetadata()
      if (!metadata.userinfo_endpoint) return null
      const token = await this.getAccessToken()
      const response = await this.options.config.fetch(metadata.userinfo_endpoint, {
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
        redirect: 'error',
        signal: AbortSignal.timeout(15_000),
      })
      if (!response.ok) return null
      const body = (await response.json()) as { name?: unknown }
      return typeof body.name === 'string' ? body.name : null
    } catch {
      return null
    }
  }
}

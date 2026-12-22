import { CLIENT_ID, type Config } from '../config.js'
import type { Logger } from '../log.js'
import type { TokenProvider } from '../tools/invoke.js'
import { allows, closure, LADDER } from '../tools/scopes.js'
import type { ToolScope } from '../tools/types.js'
import { discover, type AuthServerMetadata } from './discovery.js'
import { LoginError, runLogin } from './login.js'
import { OAuthError, postToken, revoke, type RefreshedTokens, type TokenSet } from './oauth.js'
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

const loginCommand = (scope: string) => `npx @glandais/pedalons-mcp login --scope ${scope}`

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
  private signingInScope: string | null = null
  private grantedScope: string | null = null

  constructor(private readonly options: TokenManagerOptions) {}

  private get issuer(): string {
    return this.options.config.url
  }

  async getMetadata(): Promise<AuthServerMetadata> {
    return (this.metadata ??= await discover(this.issuer, this.options.config.fetch))
  }

  /** The scope string saved at sign-in, or null when nobody is signed in. */
  async storedScope(): Promise<string | null> {
    return this.grantedScope ?? (await this.options.store.load(this.issuer))?.scope ?? null
  }

  /**
   * A token that covers `needed`. When the sign-in does not, the person is asked for more in the
   * browser: the wider access is only ever given on the consent screen of Pedalons.
   */
  async getAccessToken(needed?: ToolScope): Promise<string> {
    const covers = (scope: string | null) => !needed || (scope !== null && allows(scope, needed))
    if (this.access && this.access.expiresAt - Date.now() > SKEW_MS && covers(this.grantedScope))
      return this.access.token
    // The store, not the memory: `login --scope` may have run in another process meanwhile.
    const credential = await this.options.store.load(this.issuer)
    if (credential && covers(credential.scope))
      return this.refresh(credential.refreshToken, credential.scope)
    if (credential && this.options.config.noBrowser)
      throw new NotSignedIn(
        `This tool needs the "${needed}" scope. Ask the person to run \`${loginCommand(needed!)}\`, then retry.`
      )
    const token = await this.signInOnTheFly(needed)
    if (!covers(this.grantedScope))
      throw new NotSignedIn(
        `This tool needs the "${needed}" scope, which was not granted. Ask the person to run \`${loginCommand(needed!)}\`, then retry.`
      )
    return token
  }

  async refreshAfterUnauthorized(): Promise<string | null> {
    this.access = null
    try {
      const credential = await this.options.store.load(this.issuer)
      return credential ? await this.refresh(credential.refreshToken, credential.scope) : null
    } catch {
      return null
    }
  }

  /** Browser flow from the CLI `login` command: waits for the person, saves the result. */
  async login(scope: string): Promise<{ scope: string; storage: 'keyring' | 'file' }> {
    const tokens = await (this.options.login ?? ((s) => this.browserLogin(s)))(scope)
    const storage = await this.replaceSignIn(tokens)
    return { scope: tokens.scope, storage }
  }

  private async browserLogin(scope: string): Promise<TokenSet> {
    return runLogin({
      config: this.options.config,
      metadata: await this.getMetadata(),
      scope,
    })
  }

  private hold(tokens: RefreshedTokens): void {
    this.access = { token: tokens.accessToken, expiresAt: Date.now() + tokens.expiresIn * 1000 }
    this.grantedScope = tokens.scope
  }

  private async accept(tokens: TokenSet): Promise<'keyring' | 'file'> {
    // The new refresh token is saved before the access token is handed out.
    const storage = await this.options.store.save(this.issuer, tokens.refreshToken, tokens.scope)
    this.hold(tokens)
    return storage
  }

  /** Saves a new sign-in, then ends the one it replaces: a narrower session would stay listed in the profile. */
  private async replaceSignIn(tokens: TokenSet): Promise<'keyring' | 'file'> {
    // A renewal under way would otherwise save the former sign-in over the new one.
    await this.refreshing?.catch(() => {})
    const former = await this.options.store.load(this.issuer)
    const storage = await this.accept(tokens)
    if (former && former.refreshToken !== tokens.refreshToken) {
      try {
        await revoke(
          await this.getMetadata(),
          former.refreshToken,
          CLIENT_ID,
          this.options.config.fetch
        )
      } catch {
        // the new sign-in stands; the former one expires by itself
      }
    }
    return storage
  }

  /** One browser flow at a time: concurrent calls wait for the same one. */
  private signInOnTheFly(needed: ToolScope = 'read'): Promise<string> {
    const wanted = [this.options.defaultScope ?? 'read', needed]
    const scope = closure(wanted).at(-1) ?? LADDER[0]!
    if (this.signingIn && !allows(this.signingInScope ?? '', needed))
      return Promise.reject(
        new NotSignedIn('A Pedalons sign-in is open in the browser. Finish it first, then retry.')
      )
    if (!this.signingIn) this.signingInScope = scope
    this.signingIn ??= (async () => {
      const tokens = await (this.options.login ?? ((s) => this.browserLogin(s)))(scope)
      await this.replaceSignIn(tokens)
      return tokens.accessToken
    })().catch((error: unknown) => {
      if (!(error instanceof LoginError)) throw error
      throw new NotSignedIn(
        `${error.message}. Do not retry unless the person asks for it: each try opens their browser.`
      )
    })
    const flow = this.signingIn
    flow.then(
      () => (this.signingIn = null),
      () => (this.signingIn = null)
    )
    let timer: NodeJS.Timeout
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () =>
          reject(
            new NotSignedIn(
              `Finish signing in to Pedalons in the browser (access asked: ${scope}), then retry. ` +
                `If no browser opened, run \`${loginCommand(scope)}\`.`
            )
          ),
        this.options.onTheFlyWaitMs ?? ON_THE_FLY_WAIT_MS
      )
    })
    flow.catch(() => {})
    return Promise.race([flow, timeout]).finally(() => clearTimeout(timer))
  }

  /** Single-flight: concurrent callers share one renewal. */
  private refresh(refreshToken: string, scope: string): Promise<string> {
    this.refreshing ??= this.doRefresh(refreshToken, scope).finally(() => (this.refreshing = null))
    return this.refreshing
  }

  private async doRefresh(refreshToken: string, scope: string): Promise<string> {
    const metadata = await this.getMetadata()
    const exchange = (token: string) =>
      postToken(
        metadata,
        { grant_type: 'refresh_token', refresh_token: token, client_id: CLIENT_ID },
        this.options.config.fetch
      )
    let tokens: RefreshedTokens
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
        scope = latest.scope
      } catch {
        this.access = null
        throw new NotSignedIn('The Pedalons sign-in ended. Run `npx @glandais/pedalons-mcp login`.')
      }
    }
    const granted = tokens.scope || scope
    // No new refresh token: the store is left alone, another process may have saved a newer one.
    if (tokens.refreshToken)
      await this.accept({ ...tokens, refreshToken: tokens.refreshToken, scope: granted })
    else this.hold({ ...tokens, scope: granted })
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

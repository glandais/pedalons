import { CLIENT_ID, type Config } from '../config.js'
import { openBrowser } from './browser.js'
import type { SignInOutcome } from './callbackPage.js'
import type { AuthServerMetadata } from './discovery.js'
import { startLoopback } from './loopback.js'
import { postToken, type TokenSet } from './oauth.js'
import { createPkce, createState } from './pkce.js'

export class LoginError extends Error {}

export interface LoginOptions {
  config: Config
  metadata: AuthServerMetadata
  /** The ladder scope asked for (read, participate or content); the server closes the ladder. */
  scope: string
  /** Where the URL is announced; stderr by default. */
  announce?: (message: string) => void
  open?: (url: string) => void
  timeoutMs?: number
}

/** The browser flow: PKCE S256, redirect on a loopback port, no `resource` (the token is for the API alone). */
export async function runLogin(options: LoginOptions): Promise<TokenSet> {
  const { config, metadata } = options
  const announce = options.announce ?? ((m: string) => process.stderr.write(m + '\n'))
  const open = options.open ?? openBrowser
  const pkce = createPkce()
  const state = createState()
  const loopback = await startLoopback(options.timeoutMs)
  let outcome: SignInOutcome = 'failed'
  try {
    const url = new URL(metadata.authorization_endpoint)
    url.search = new URLSearchParams({
      response_type: 'code',
      client_id: CLIENT_ID,
      redirect_uri: loopback.redirectUri,
      code_challenge: pkce.challenge,
      code_challenge_method: 'S256',
      state,
      scope: `openid profile ${options.scope}`,
    }).toString()
    announce(`Sign in to Pedalons: open ${url.toString()}`)
    if (!config.noBrowser) open(url.toString())
    let params: URLSearchParams
    try {
      params = await loopback.result
    } catch (error) {
      throw new LoginError(error instanceof Error ? error.message : 'Sign-in failed')
    }
    if (params.get('state') !== state)
      throw new LoginError('Sign-in refused: the state does not match')
    if (params.get('iss') !== metadata.issuer)
      throw new LoginError('Sign-in refused: unexpected issuer')
    if (params.has('error')) {
      if (params.get('error') === 'access_denied') outcome = 'refused'
      throw new LoginError(
        `Sign-in refused by Pedalons (${params
          .get('error')!
          .slice(0, 40)
          .replace(/[^\w-]/g, '')})`
      )
    }
    const code = params.get('code')
    if (!code) throw new LoginError('Sign-in refused: no code returned')
    const tokens = await postToken(
      metadata,
      {
        grant_type: 'authorization_code',
        code,
        client_id: CLIENT_ID,
        redirect_uri: loopback.redirectUri,
        code_verifier: pkce.verifier,
      },
      config.fetch
    )
    outcome = 'success'
    return tokens
  } finally {
    await loopback.respond(outcome)
    loopback.close()
  }
}

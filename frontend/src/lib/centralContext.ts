import { safeNextPath } from '@/lib/safeNextPath'

/*
 * The central sign-in context, apart from `centralSignIn.ts` (which re-exports it): that module reads
 * the route table through `pinnedHistory`, so a page's data companion, which the route table imports,
 * cannot import it (docs/LEDGER_*.md WEB-378).
 */

/** The central sign-in context the main site's pages carry (client_id, state, code_challenge, next, mode). */
export interface CentralContext {
  clientId: string
  state: string
  codeChallenge: string
  next: string
  /** `forgot`: `CentralLoginPage` hands over to the forgotten-password form (docs/LEDGER_*.md API-291). */
  mode?: 'register' | 'forgot'
}

/** An alias' client id, as the contexts and the e-mailed links name it. */
export const CLIENT_ID = /^alias:[0-9a-z]{13}$/
const PKCE_VALUE = /^[A-Za-z0-9_-]{43}$/

/** The context in a query string, or null when it is absent or malformed. */
export function readCentralContext(search: string): CentralContext | null {
  const params = new URLSearchParams(search)
  const clientId = params.get('client_id') ?? ''
  const state = params.get('state') ?? ''
  const codeChallenge = params.get('code_challenge') ?? ''
  if (!CLIENT_ID.test(clientId) || !PKCE_VALUE.test(state) || !PKCE_VALUE.test(codeChallenge)) {
    return null
  }
  if (params.get('code_challenge_method') !== 'S256') return null
  return {
    clientId,
    state,
    codeChallenge,
    next: safeNextPath(params.get('next')) ?? '/',
    ...(params.get('mode') === 'register' && { mode: 'register' as const }),
    ...(params.get('mode') === 'forgot' && { mode: 'forgot' as const }),
  }
}

/** The context as a query string, without the leading `?`; read back by `readCentralContext`. */
export function centralQuery(ctx: CentralContext): string {
  const params = new URLSearchParams({
    client_id: ctx.clientId,
    state: ctx.state,
    code_challenge: ctx.codeChallenge,
    code_challenge_method: 'S256',
    next: ctx.next,
  })
  if (ctx.mode) params.set('mode', ctx.mode)
  return params.toString()
}

/** The context without its mode: what a page reached from the sign-in screen links back with. */
export function withoutMode(ctx: CentralContext): CentralContext {
  const rest = { ...ctx }
  delete rest.mode
  return rest
}

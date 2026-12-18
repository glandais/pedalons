import { matchPath, type Location } from 'react-router-dom'
import type { CentralReturnRequest, MainSiteDto } from '@/api/dto'
import { getPinnedTeamSlug } from '@/config/appConfig'
import { pathVariants } from '@/config/paths'
import { toBrowser } from '@/config/pinnedHistory'
import { safeNextPath } from '@/lib/safeNextPath'

/*
 * Signing in on a team's own domain (a DomainAlias) happens on the main site: the alias sends the
 * browser to `/api/auth/central/start`, which hands it to the main site's `/connexion/site`, which
 * hands a code back (docs/LEDGER_*.md API-269, WEB-317). Everything here is pure, so the server
 * render (`entry-server.tsx`) and the client share it.
 */

export const CENTRAL_START = '/api/auth/central/start'

/** `/api/auth/central/start?next=…[&mode=register]` — a navigation, never a fetch. */
export function centralStartUrl(next: string, mode?: 'register'): string {
  return `${CENTRAL_START}?next=${encodeURIComponent(next)}${mode === 'register' ? '&mode=register' : ''}`
}

/** The `?signin_error=` values `/api/auth/central/callback` and `start` send back to a team site. */
export type CentralSignInErrorKey = 'expired' | 'failed' | 'unavailable'

export function centralSignInErrorKey(value: string | null): CentralSignInErrorKey | null {
  return value === 'expired' || value === 'failed' || value === 'unavailable' ? value : null
}

export type AliasRouteId =
  | 'login'
  | 'register'
  | 'verifyEmail'
  | 'forgotPassword'
  | 'resetPassword'
  | 'oauthAuthorize'
  | 'centralLogin'
  | 'deviceVerifyGarmin'
  | 'deviceVerifyKaroo'
  | 'deviceHammerhead'
  | 'admin'

/** The routes whose page lives on the main site only: an alias hands them over, same path and query. */
const HANDOFF: readonly Exclude<AliasRouteId, 'login' | 'register'>[] = [
  'verifyEmail',
  'forgotPassword',
  'resetPassword',
  'oauthAuthorize',
  'centralLogin',
  'deviceVerifyGarmin',
  'deviceVerifyKaroo',
  'deviceHammerhead',
]

/** `/inscription`, `/register`: reserved to the app (`appOnlyFallbacks`), the router sends them to the login. */
const REGISTER_PATTERNS = ['/register', '/inscription']

function trimSlash(pathname: string): string {
  return pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname
}

/**
 * The route an alias hands to its main site, by browser path (both languages), `admin` standing for
 * every `/plateforme*` route; null for any other.
 */
export function aliasRouteId(pathname: string): AliasRouteId | null {
  const path = trimSlash(pathname)
  const is = (variants: Record<string, string>) =>
    Object.values(variants).some((pattern) => matchPath({ path: pattern, end: true }, path))
  if (is(pathVariants.login())) return 'login'
  if (REGISTER_PATTERNS.includes(path)) return 'register'
  for (const id of HANDOFF) {
    if (is(pathVariants[id]())) return id
  }
  const adminRoots = Object.values(pathVariants.admin())
  if (adminRoots.some((root) => path === root || path.startsWith(root + '/'))) return 'admin'
  return null
}

/** Where a main-site-only page of an alias goes, or null when `pathname` is not one. */
export function aliasHandoffUrl(args: {
  pathname: string
  search: string
  mainSite: MainSiteDto | null | undefined
}): string | null {
  if (!args.mainSite) return null
  const id = aliasRouteId(args.pathname)
  if (id === null || id === 'login' || id === 'register') return null
  return args.mainSite.url + args.pathname + args.search
}

/**
 * Where a document request on an alias goes instead of rendering, or null to render. `mainSite`
 * null (the main site) → always null.
 */
export function aliasAuthRedirect(args: {
  pathname: string
  search: string
  mainSite: MainSiteDto | null | undefined
  signedIn: boolean
}): string | null {
  const { pathname, search, mainSite, signedIn } = args
  if (!mainSite) return null
  const id = aliasRouteId(pathname)
  if (id === null) return null
  const params = new URLSearchParams(search)
  if (id === 'login') {
    if (params.has('signin_error')) return null
    const next = safeNextPath(params.get('next')) ?? '/'
    if (signedIn) return next
    return centralStartUrl(next, params.get('mode') === 'register' ? 'register' : undefined)
  }
  if (id === 'register') {
    if (signedIn) return '/'
    return centralStartUrl(safeNextPath(params.get('next')) ?? '/', 'register')
  }
  return aliasHandoffUrl({ pathname, search, mainSite })
}

/** The central sign-in context the main site's pages carry (client_id, state, code_challenge, next, mode). */
export interface CentralContext {
  clientId: string
  state: string
  codeChallenge: string
  next: string
  /** `forgot`: `CentralLoginPage` hands over to the forgotten-password form (docs/LEDGER_*.md API-291). */
  mode?: 'register' | 'forgot'
}

const CLIENT_ID = /^alias:[0-9a-z]{13}$/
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

/**
 * The `site` hint of an e-mailed link (`alias:<tsid>`, docs/LEDGER_*.md API-291), or null when it
 * is absent or malformed. It names the team site the request came from, never a path: the page of a
 * dead link asks `GET /api/auth/central/restart` where to start again there.
 */
export function readSiteHint(search: string): string | null {
  const site = new URLSearchParams(search).get('site')
  return site !== null && CLIENT_ID.test(site) ? site : null
}

/** What a sign-up or a password reset sends so the e-mailed link leads back to the team site. */
export function centralReturnOf(ctx: CentralContext): CentralReturnRequest {
  return { clientId: ctx.clientId, next: ctx.next }
}

/**
 * The browser-space path to come back to on an alias: `?next=`, else the router state's `from`
 * (a router path, so mapped by `toBrowser` on a pinned host), else `/`.
 */
export function aliasNextPath(location: Pick<Location, 'search' | 'state'>): string {
  const next = safeNextPath(new URLSearchParams(location.search).get('next'))
  if (next) return next
  const from = location.state?.from as { pathname?: string; search?: string } | undefined
  if (from?.pathname) {
    const pathname = getPinnedTeamSlug() ? toBrowser(from.pathname) : from.pathname
    return safeNextPath(`${pathname}${from.search ?? ''}`) ?? '/'
  }
  return '/'
}

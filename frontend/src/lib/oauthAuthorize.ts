/**
 * The request an external application puts on `/oauth/authorize` (OAuth 2.0 authorization code
 * flow with PKCE, docs/LEDGER_*.md API-199), read from the query string before anything is shown.
 *
 * Applications are registered (docs/LEDGER_*.md API-201): the backend checks the client and the
 * `redirect_uri` against what its owner declared, and says where a refusal goes. What is checked
 * here only spares a request that cannot succeed.
 */
export interface OAuthAuthorizeParams {
  clientId: string
  redirectUri: string
  codeChallenge: string
  state?: string
  /** Space-separated scopes asked for (docs/LEDGER_*.md API-268); the backend keeps the ones it knows. */
  scope?: string
  /** Copied into the id_token when `openid` is granted. */
  nonce?: string
  /** `none` or `consent` are served (docs/LEDGER_*.md API-270); the backend refuses any other. */
  prompt?: string
  /** Not served: the backend refuses it, and the screen says so. */
  maxAge?: string
  /** The resource (RFC 8707) the access token is for, one value at most (docs/LEDGER_*.md API-305). */
  resource?: string
  /** Only `query` is served; any other value makes the request invalid. */
  responseMode?: 'query'
}

/**
 * Schemes a browser runs or reads locally instead of navigating to. The page assigns the redirect
 * to `window.location`: a `javascript:` URI there would run in the site's own origin.
 */
const FORBIDDEN_SCHEMES = new Set(['javascript', 'data', 'vbscript', 'blob', 'file', 'about'])

const SCHEME = /^([a-z][a-z0-9+.-]*):/i
// Control and format characters (line breaks, bidi overrides, zero-width): what the member reads
// must be what was sent.
const INVISIBLE = /[\p{Cc}\p{Cf}]/u
// `https://pedalons.fr@elsewhere.example/` goes elsewhere.
const USERINFO = /^[a-z][a-z0-9+.-]*:\/\/[^/?]*@/i
const CODE_CHALLENGE = /^[A-Za-z0-9_-]{43}$/

/** An absolute URI without a fragment, whose scheme a browser navigates to. */
export function isUsableRedirectUri(redirectUri: string): boolean {
  const scheme = SCHEME.exec(redirectUri)?.[1]
  return (
    scheme !== undefined &&
    !FORBIDDEN_SCHEMES.has(scheme.toLowerCase()) &&
    !redirectUri.includes('#') &&
    !/\s/.test(redirectUri) &&
    !INVISIBLE.test(redirectUri) &&
    !USERINFO.test(redirectUri) &&
    redirectUri.length <= 2000
  )
}

/** The request of the query string, or null when it is incomplete or not one this flow serves. */
export function parseAuthorizeParams(search: URLSearchParams): OAuthAuthorizeParams | null {
  const clientId = search.get('client_id')?.trim()
  const redirectUri = search.get('redirect_uri')?.trim()
  const codeChallenge = search.get('code_challenge')
  const state = search.get('state') ?? undefined
  const scope = search.get('scope') ?? undefined
  const nonce = search.get('nonce') ?? undefined
  const responseMode = search.get('response_mode') ?? undefined
  const prompt = search.get('prompt') ?? undefined
  const maxAge = search.get('max_age') ?? undefined
  const resources = search.getAll('resource')
  const resource = resources[0]

  if (
    search.get('response_type') !== 'code' ||
    search.get('code_challenge_method') !== 'S256' ||
    !clientId ||
    clientId.length > 255 ||
    INVISIBLE.test(clientId) ||
    !redirectUri ||
    !isUsableRedirectUri(redirectUri) ||
    !codeChallenge ||
    !CODE_CHALLENGE.test(codeChallenge) ||
    (state !== undefined && state.length > 500) ||
    (scope !== undefined && (scope.length > 500 || INVISIBLE.test(scope))) ||
    (nonce !== undefined && (nonce.length > 500 || INVISIBLE.test(nonce))) ||
    (prompt !== undefined && (prompt.length > 500 || INVISIBLE.test(prompt))) ||
    (maxAge !== undefined && (maxAge.length > 500 || INVISIBLE.test(maxAge))) ||
    (responseMode !== undefined && responseMode !== 'query') ||
    resources.length > 1 ||
    (resource !== undefined && (resource.length > 300 || INVISIBLE.test(resource)))
  ) {
    return null
  }
  return {
    clientId,
    redirectUri,
    codeChallenge,
    state,
    scope,
    nonce,
    responseMode,
    prompt,
    maxAge,
    resource,
  }
}

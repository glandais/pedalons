import type { OAuthRedirectKind } from '@/api/dto'

/**
 * The rules a declared application's return address (`redirect_uri`) must meet, ported from the
 * backend's `OAuthRedirectUris` (docs/LEDGER_*.md API-201, WEB-316). Indicative only: the form
 * uses it to say what is wrong before the call, and the server decides. Written with regular
 * expressions, not `URL`, which normalizes in its own way.
 */

const FORBIDDEN_SCHEMES = new Set(['javascript', 'data', 'vbscript', 'blob', 'file', 'about'])
const SCHEME = /^([a-z][a-z0-9+.-]*):/i
const INVISIBLE = /[\p{Cc}\p{Cf}]/u
const USERINFO = /^[a-z][a-z0-9+.-]*:\/\/[^/?]*@/i
const PRIVATE_SCHEME = /^[a-z][a-z0-9+-]*(\.[a-z0-9+-]+)+$/
const HTTPS_AUTHORITY = /^\/\/(\[[0-9a-f:.]+\]|[^/?:@[\]]+)(?::(\d{1,5}))?(?=[/?]|$)/i
const LOOPBACK_AUTHORITY = /^\/\/(127\.0\.0\.1|\[::1\])(?::(\d{1,5}))?(?=[/?]|$)/

export const MAX_REDIRECT_URI_LENGTH = 2000

export interface NormalizedRedirectUri {
  uri: string
  kind: OAuthRedirectKind
}

/** The stored form of a return address and its kind, or null when the server would refuse it. */
export function normalizeRedirectUri(raw: string): NormalizedRedirectUri | null {
  const value = raw.trim()
  if (!value || value.length > MAX_REDIRECT_URI_LENGTH) return null
  if (INVISIBLE.test(value) || /\s/.test(value) || value.includes('#') || USERINFO.test(value)) {
    return null
  }
  const match = SCHEME.exec(value)
  if (!match) return null
  const scheme = match[1].toLowerCase()
  if (FORBIDDEN_SCHEMES.has(scheme)) return null
  const rest = value.slice(match[0].length)

  if (scheme === 'https') {
    const authority = HTTPS_AUTHORITY.exec(rest)
    if (!authority) return null
    const port = authority[2]
    const keepPort = port !== undefined && Number(port) !== 443
    return {
      uri: `https://${authority[1].toLowerCase()}${keepPort ? `:${port}` : ''}${rest.slice(authority[0].length)}`,
      kind: 'HTTPS',
    }
  }
  if (scheme === 'http') {
    const authority = LOOPBACK_AUTHORITY.exec(rest)
    if (!authority) return null
    return { uri: `http://${authority[1]}${rest.slice(authority[0].length)}`, kind: 'LOOPBACK' }
  }
  if (!PRIVATE_SCHEME.test(scheme)) return null
  if (scheme === 'fr.pedalons' || scheme.startsWith('fr.pedalons.')) return null
  return { uri: `${scheme}:${rest}`, kind: 'PRIVATE_SCHEME' }
}

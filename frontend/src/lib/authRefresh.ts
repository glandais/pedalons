import { ErrorCode, type ErrorResponse, type UserDto } from '@/api/dto'

/**
 * Whether a 401 on `url` is worth a refresh-and-retry.
 *
 * Everything outside `/api/auth/` is. Inside it, only the endpoints that require the access token
 * are: `logout-all`, the e-mail change request and the passkey management calls (list, delete,
 * registration). Excluded along with the public ones — login, refresh, passkey authentication —
 * an expired access token failed them with a 401 instead of being refreshed. Same table as the
 * mobile's `refreshesOn401` (docs/LEDGER_*.md MOB-32, WEB-28).
 */
export function refreshesOn401(url: string | undefined): boolean {
  if (!url) return true
  if (!url.includes('/api/auth/')) return true
  if (url.includes('/api/auth/logout-all') || url.includes('/api/auth/email/change-request')) {
    return true
  }
  // `authenticate` and `authentication-options` are public: they sign in.
  return url.includes('/api/auth/passkeys') && !url.includes('authenticat')
}

/** The session a refresh gives back. */
export interface RefreshedSession {
  accessToken: string
  user: UserDto
  hasPasskeys?: boolean
}

/** The server's answer to a refresh: renewed, refused (session over), or without a verdict. */
export type RefreshAnswer =
  { status: 'ok'; session: RefreshedSession } | { status: 'refused' } | { status: 'failed' }

/** Asks for a new access token from the refresh cookie. Never throws, and stores nothing. */
export async function requestRefresh(): Promise<RefreshAnswer> {
  try {
    const response = await fetch('/api/auth/refresh', { method: 'POST', credentials: 'include' })
    if (!response.ok) return { status: (await isSessionOver(response)) ? 'refused' : 'failed' }
    return { status: 'ok', session: (await response.json()) as RefreshedSession }
  } catch {
    return { status: 'failed' }
  }
}

/**
 * Whether a failed refresh says the session is over: a 401, a 403, or the 400 `SESSION_EXPIRED` the
 * backend answers past the session's thirty days, until its nightly purge. Anything else — the
 * 429 of the rate limiter, a 5xx, another 400 — says nothing of it (docs/LEDGER_*.md WEB-383).
 */
async function isSessionOver(response: Response): Promise<boolean> {
  if (response.status === 401 || response.status === 403) return true
  if (response.status !== 400) return false
  const body = (await response.json()) as Partial<ErrorResponse> | null
  return body?.code === ErrorCode.SESSION_EXPIRED
}

/**
 * The team invitation link (API-340) a signed-out visitor is signing up from. The activation mail
 * opens another tab, where sessionStorage is empty, and unlike an e-mail invitation the server
 * cannot find a link by address: the token waits in localStorage, for a day at most.
 *
 * Only a well-formed token is kept or handed back, never a path: nothing here can redirect
 * elsewhere than the join page.
 */
const KEY = 'pendingTeamJoinLink'
const MAX_AGE_MS = 24 * 60 * 60 * 1000
const TOKEN = /^[A-Za-z0-9_-]{43}$/

export function savePendingJoinLink(token: string): void {
  if (!TOKEN.test(token)) return
  try {
    localStorage.setItem(KEY, JSON.stringify({ token, savedAt: Date.now() }))
  } catch {
    // Storage refused: the link is still in the chat it came from.
  }
}

export function clearPendingJoinLink(): void {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Nothing was stored then.
  }
}

/** The stored token, removed by this read; null when there is none, or an outdated one. */
export function takePendingJoinLink(): string | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    localStorage.removeItem(KEY)
    const { token, savedAt } = JSON.parse(raw) as { token?: unknown; savedAt?: unknown }
    if (typeof token !== 'string' || !TOKEN.test(token)) return null
    if (typeof savedAt !== 'number' || Date.now() - savedAt > MAX_AGE_MS) return null
    return token
  } catch {
    return null
  }
}

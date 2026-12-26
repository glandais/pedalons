import { createPath, parsePath, redirect, replace } from 'react-router-dom'
import { getPinnedTeamSlug } from './appConfig'
import { toBrowser } from './pinnedHistory'

/**
 * How a loader leaves its address (docs/LEDGER_*.md WEB-427).
 *
 * In the browser a PUSH has not happened yet when its loader runs: the entry to replace is the page
 * the visitor is leaving, so `replace()` there makes Back skip it. A redirect on the way to a new
 * page must therefore push (`redirect()`). Back or forward onto an address that now redirects is the
 * opposite: the address bar already shows it, and pushing would send Back into it again.
 *
 * A loader is not told the history action, but the address bar tells: it already reads the loader's
 * URL on a POP (and on the first load or a revalidation), not on a PUSH. A link or `navigate` with
 * `replace` needs nothing here: React Router keeps the replace whatever the loader throws. The server
 * answers the same 302 either way.
 */

/**
 * The address the last in-place redirect went to. Its loader runs while the address bar still shows
 * the entry being redirected, which looks like a PUSH: a chain must go on replacing.
 */
let replacedTo: string | undefined

/**
 * Call when the loader starts, before any `await` (the address bar is read then), whether it ends up
 * redirecting or not; throw what the returned function answers for the address to go to.
 */
export function loaderRedirect(request: Request): (to: string) => Response {
  // None on the server.
  const bar = typeof window === 'undefined' ? undefined : window.location
  // On a pinned host `request.url` is already in browser space, like the address bar.
  const asked = new URL(request.url)
  const address = asked.pathname + asked.search
  const chained = replacedTo === address
  replacedTo = undefined
  const pushing = !chained && bar?.origin === asked.origin && bar.pathname + bar.search !== address

  return (to) => {
    if (pushing) return redirect(to)
    // An interrupted navigation's redirect is dropped: nothing will follow it.
    if (bar && !request.signal.aborted) replacedTo = browserAddress(to, asked.origin)
    return replace(to)
  }
}

/** The path and query the next loader's `request.url` will carry for a redirect to `to`. */
function browserAddress(to: string, origin: string): string {
  const parsed = parsePath(to)
  const pathname = parsed.pathname ?? '/'
  const url = new URL(
    createPath({
      ...parsed,
      pathname: getPinnedTeamSlug() ? toBrowser(pathname) : pathname,
    }),
    origin
  )
  return url.pathname + url.search
}

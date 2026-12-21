import type { AuthRequirement, RouteConfig } from '@/config/routes.types'

/** What a document request needs on this route: `auth`, unless the page's own guard reads the URL. */
function requirementOf(route: RouteConfig, search: string): AuthRequirement {
  return route.authFromSearch?.(new URLSearchParams(search)) ?? route.auth
}

/**
 * Where a document request goes instead of rendering a page its visitor may not open, or null to
 * render (docs/LEDGER_*.md WEB-378). `ProtectedRoute` decides the same on the client, but its
 * `<Navigate>` navigates from an effect: on the server it does nothing, and the answer was a 200
 * with an empty page. Pure; the paths are the browser's.
 *
 * - a members-only page without a session: the login, which comes back through `?next=`
 *   (`LoginForm`) — the router state `ProtectedRoute` uses does not survive a document request;
 * - the login or the forgotten password with a session: the home page, **never `next`**. Like the
 *   client, so a crafted link sends a member nowhere, and a `next` that itself answers with the
 *   login cannot loop;
 * - a session that is not known (`undefined`: the refresh timed out or failed): render, the client
 *   finds out. A member must not be sent to the login because the backend was slow (WEB-39).
 */
export function ssrAuthRedirect(args: {
  route: RouteConfig | undefined
  /** The browser's path and query. */
  url: string
  search: string
  signedIn: boolean | undefined
  loginPath: string
  homePath: string
}): string | null {
  const { route, url, search, signedIn, loginPath, homePath } = args
  if (!route || signedIn === undefined) return null
  const requirement = requirementOf(route, search)
  if (requirement === 'authenticated' && !signedIn) {
    return `${loginPath}?next=${encodeURIComponent(url)}`
  }
  if (requirement === 'unauthenticated' && signedIn) return homePath
  return null
}

import type { QueryClient } from '@tanstack/react-query'
import { paths } from '@/config/paths'
import type { RouteParams } from '@/config/routes.types'
import {
  centralQuery,
  readCentralContext,
  withoutMode,
  type CentralContext,
} from '@/lib/centralContext'
import { useAuthStore } from '@/store/authStore'

/**
 * Where the central sign-in screen leaves to for someone who is not signed in here: « Demander un
 * nouveau lien sur … » of a dead reset link goes straight to the forgotten-password form, its context
 * without the mode, so that its « Retour » comes back to the sign-in form (docs/LEDGER_*.md API-291).
 * One rule for the route's loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function centralLoginLeavesTo(ctx: CentralContext): string | undefined {
  if (ctx.mode !== 'forgot') return undefined
  return `${paths.forgotPassword()}?${centralQuery(withoutMode(ctx))}`
}

/**
 * The `central-login` route's `dataRedirect`: {@link centralLoginLeavesTo}, once it is known that
 * nobody is signed in. A member stays: that form is closed to them.
 */
export function centralLoginDataRedirect(
  _queryClient: QueryClient,
  _params: RouteParams,
  url: URL
): string | undefined {
  const { isInitialized, isAuthenticated } = useAuthStore.getState()
  if (!isInitialized || isAuthenticated) return undefined
  const ctx = readCentralContext(url.search)
  return ctx ? centralLoginLeavesTo(ctx) : undefined
}

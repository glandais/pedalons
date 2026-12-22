import type { QueryClient } from '@tanstack/react-query'
import type { TeamDetailDto } from '@/api/dto'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { useAuthStore } from '@/store/authStore'
import type { AuthRequirement, RouteParams } from './routes.types'

/**
 * The team a `dataRedirect` may decide on (docs/LEDGER_*.md WEB-378), read from the cache the
 * route's `prefetch` filled. `undefined`, hence no redirect, when something else has to answer:
 *
 * - no team in the cache: refused or missing, the page stays a 404 (`teamPageStatus`);
 * - the session is unknown (a refresh that timed out or failed, or not made yet in the browser):
 *   nobody is sent elsewhere because the backend is slow (WEB-39);
 * - nobody is signed in on an `authenticated` route: the login comes first. In the browser the
 *   loader runs before `ProtectedRoute`, with the team possibly in the cache already;
 * - the team was read under a former slug: the 301 to its address comes first.
 */
export function readGuardTeam(
  queryClient: QueryClient,
  params: RouteParams,
  auth: AuthRequirement
): TeamDetailDto | undefined {
  if (!params.teamSlug) return undefined
  const { isInitialized, isAuthenticated } = useAuthStore.getState()
  if (!isInitialized) return undefined
  if (auth === 'authenticated' && !isAuthenticated) return undefined
  const team = queryClient.getQueryData<TeamDetailDto>(getGetTeamQueryKey(params.teamSlug))
  return team?.slug === params.teamSlug ? team : undefined
}

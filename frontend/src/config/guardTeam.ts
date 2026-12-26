import type { QueryClient, QueryKey } from '@tanstack/react-query'
import type { TeamDetailDto } from '@/api/dto'
import { getGetTeamQueryKey } from '@/api/endpoints/teams/teams'
import { selectIsPlatformAdmin, useAuthStore } from '@/store/authStore'
import { paths } from './paths'
import type { AuthRequirement, RouteConfig, RouteParams } from './routes.types'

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

type DataRedirect = NonNullable<RouteConfig['dataRedirect']>

/**
 * The `dataRedirect` of an `authenticated` page guarded by its team alone — a module, a role:
 * `leavesTo` is the page's own rule, applied to the team {@link readGuardTeam} lets it decide on.
 */
export function teamDataRedirect(
  leavesTo: (team: TeamDetailDto, isPlatformAdmin: boolean) => string | undefined
): DataRedirect {
  return (queryClient, params) => {
    const team = readGuardTeam(queryClient, params, 'authenticated')
    return team && leavesTo(team, selectIsPlatformAdmin(useAuthStore.getState()))
  }
}

/**
 * The `dataRedirect` of an edit page, which also needs the content it edits: nothing when that was
 * not read, so that a missing ride, trip, post, route or page stays a 404.
 */
export function teamContentDataRedirect<T>(
  contentKey: (params: RouteParams) => QueryKey,
  leavesTo: (team: TeamDetailDto, content: T) => string | undefined
): DataRedirect {
  return (queryClient, params) => {
    const team = readGuardTeam(queryClient, params, 'authenticated')
    const content = team && queryClient.getQueryData<T>(contentKey(params))
    return team && content && leavesTo(team, content)
  }
}

/**
 * The `dataRedirect` of the platform's administration (`AdminLayout`): the home page, for a signed-in
 * person who does not administer the platform (docs/LEDGER_*.md WEB-378). Silent, as
 * {@link readGuardTeam} is, while the session is unknown and before the login.
 */
export const platformAdminDataRedirect: DataRedirect = () => {
  const state = useAuthStore.getState()
  if (!state.isInitialized || !state.isAuthenticated || !state.user) return undefined
  return selectIsPlatformAdmin(state) ? undefined : paths.home()
}

/**
 * Whether the team was read under a former slug, for the fullscreen maps, which decide on the ride or
 * the trip alone (a link reader of a private team has no team in the cache): the 301 to the team's
 * address comes first.
 */
export function underFormerTeamSlug(queryClient: QueryClient, teamSlug: string): boolean {
  const team = queryClient.getQueryData<TeamDetailDto>(getGetTeamQueryKey(teamSlug))
  return !!team && team.slug !== teamSlug
}

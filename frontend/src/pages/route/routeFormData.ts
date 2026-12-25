import type { QueryClient } from '@tanstack/react-query'
import { useGetTeam } from '@/api/endpoints/teams/teams'
import {
  useGetRoute,
  useGetRoutePlannerState,
  prefetchGetRouteQuery,
} from '@/api/endpoints/routes/routes'
import { prefetchTeamTags } from '@/config/prefetchHelpers'
import { CLIENT_ONLY_QUERY } from '@/lib/prefetchAudit'
import type { RouteDto, TeamDetailDto } from '@/api/dto'
import { teamAccess } from '@/lib/teamAccess'
import { paths } from '@/config/paths'
import { teamRoutesLeavesTo } from './routeListData'

/**
 * The one description of what `CreateRoutePage` and `EditRoutePage` read, consumed two ways: the
 * pages call {@link useCreateRouteFormData} / {@link useEditRouteFormData} for the query results,
 * the `route-new` and `route-edit` routes in `routes.config.ts` prefetch the same data server-side.
 * Same contract as `pages/ride/rideFormData.ts` — its own module so `routes.config.ts`, which
 * imports it eagerly, doesn't pull either page (or its lazy chunk, `RouteEditor` in particular) out
 * of its bundle.
 *
 * The team query itself is deliberately NOT covered here: both routes are wrapped in
 * `teamScopedPrefetch` in `routes.config.ts`, which already prefetches `GET /api/teams/{slug}` (and
 * gates the whole prefetch on authentication) — the shared machinery ~15 admin routes reuse. This
 * module only adds what's specific to each form.
 */

/**
 * `CreateRoutePage` reads the team itself — the form starts from an empty route, no GPX or points
 * to preload — and `RouteEditor`'s `TagPicker` reads the team's route tags. The team is covered
 * server-side by the `teamScopedPrefetch` wrapper on `route-new` in `routes.config.ts`;
 * {@link prefetchCreateRouteForm} adds the tags only, since prefetching the team again would fetch
 * it a second time under the same key.
 */
export function useCreateRouteFormData(teamSlug?: string) {
  return useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
}

/**
 * Every query `EditRoutePage` itself owns, returned as the raw query results so the page keeps
 * reading `.data` / `.isLoading` directly.
 *
 * <p>`plannerState` is the editing state saved with the track (control points, pieces), read only
 * to edit: for a team that has the planner, a member who can edit, a route of a single track. It is
 * deliberately NOT prefetched server-side (see {@link prefetchEditRouteForm}): the page is
 * authenticated, and the state may weigh hundreds of KB, which would land in the HTML. It is never
 * served from the cache either (`gcTime: 0`): the planner takes its state once, on mounting, and
 * must not open on one from before a save.
 */
export function useEditRouteFormData(teamSlug?: string, routeSlug?: string) {
  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
  const route = useGetRoute(teamSlug!, routeSlug!, {
    query: { enabled: !!teamSlug && !!routeSlug },
  })
  // The backend's answer for this route (docs/LEDGER_*.md WEB-166, decision D7).
  const canEdit = !!route.data?.permissions.canEdit
  const plannerState = useGetRoutePlannerState(teamSlug!, routeSlug!, {
    query: {
      enabled: !!teamSlug && !!routeSlug && canEdit && route.data?.tracks.length === 1,
      staleTime: 0,
      gcTime: 0,
      retry: false,
      refetchOnWindowFocus: false,
      // Deliberately not prefetched (above): the prefetch audit must not call it a gap.
      meta: { [CLIENT_ONLY_QUERY]: true },
    },
    // A failed read is shown by the page itself (the track opens as an import)
    request: { skipErrorToast: true },
  })
  return { team, route, plannerState }
}

/** Server-side counterpart of what `RouteEditor` reads on a new route: its `TagPicker`'s tags. */
export async function prefetchCreateRouteForm(queryClient: QueryClient, teamSlug: string) {
  await prefetchTeamTags(queryClient, teamSlug, 'ROUTE')
}

/**
 * Server-side counterpart of {@link useEditRouteFormData}'s route-specific query and the editor's
 * tags (the team itself comes from the `teamScopedPrefetch` wrapper).
 */
export async function prefetchEditRouteForm(
  queryClient: QueryClient,
  teamSlug: string,
  routeSlug: string
) {
  await Promise.all([
    prefetchGetRouteQuery(queryClient, teamSlug, routeSlug),
    prefetchCreateRouteForm(queryClient, teamSlug),
  ])
}

/**
 * Where a new route's form leaves to, and the route generator with it: the team, when it switched its
 * routes off; the route list, for anyone but its organizers. One rule for the routes' loaders and the
 * pages' own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function createRouteLeavesTo(
  team: TeamDetailDto,
  isPlatformAdmin: boolean
): string | undefined {
  const moduleOff = teamRoutesLeavesTo(team)
  if (moduleOff) return moduleOff
  return teamAccess(team, isPlatformAdmin).isOrganizer ? undefined : paths.routes(team.slug)
}

/**
 * Where a route's edit form leaves to: the team, when it switched its routes off; the route list, for
 * whom the backend's answer (docs/LEDGER_*.md WEB-166, decision D7) says may not edit it. One rule for
 * the route's loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function editRouteLeavesTo(
  team: TeamDetailDto,
  route: Pick<RouteDto, 'permissions'>
): string | undefined {
  const moduleOff = teamRoutesLeavesTo(team)
  if (moduleOff) return moduleOff
  return route.permissions.canEdit ? undefined : paths.routes(team.slug)
}

import type { QueryClient, QueryKey } from '@tanstack/react-query'
import {
  getCountAllRoutesQueryKey,
  getCountRoutesQueryKey,
  getGetAllRoutesBoundsQueryKey,
  getGetRouteQueryKey,
  getGetRoutesBoundsQueryKey,
  getListAllRoutesQueryKey,
  getListRoutesQueryKey,
  getGetRoutesBulkQueryKey,
} from '@/api/endpoints/routes/routes'
import { getGetRouteRetouchOfferQueryKey } from '@/api/endpoints/route-generator/route-generator'
import { getGetTeamDashboardQueryKey } from '@/api/endpoints/teams/teams'
import { refreshRideTemplates } from '@/lib/rideTemplateCache'

/**
 * Invalidates every cached view of a team's routes that a route mutation (create, update, delete,
 * undelete, slug change, GPX upload) can have changed: the team's routes list, count and map bounds,
 * the cross-team ones (`/api/routes`, which lists every team's routes), the team dashboard, the
 * single-route detail and its retouch offer (when the mutation targets one route — pass its
 * *previous* slug on a slug change), and every `/routes/bulk` query for the team.
 *
 * The retouch offer carries the track's length and bounds, and is refused while a new track is being
 * analysed: kept for its 5 min `staleTime` after a new track, it would offer the old track's bounds
 * (docs/LEDGER_*.md WEB-212).
 *
 * Each path is its own first key element (`/api/teams/x/routes` does not prefix
 * `/api/teams/x/routes/count`), so every list-like key is named here; invalidating one without
 * params reaches all its filter variants.
 *
 * `/routes/bulk` (`getGetRoutesBulkQueryKey`) is keyed on its own params (slug set, geometry) —
 * a query key disjoint from the single-route key's prefix, so react-query's partial
 * matching never reaches it by invalidating the single-route key alone. A bulk query result can
 * hold any slug set (a ride's groups, a trip's stages, a map view), so there's no cheaper correct
 * granularity than invalidating every bulk query of the team — done here by invalidating the key
 * without params, which react-query partial-matches against every params variant.
 *
 * The team's ride templates go too: they name their groups' routes, and a form that opened on a
 * cached template would send a route deleted since, which the server refuses (docs/LEDGER_*.md
 * API-339).
 *
 * Call this from every route mutation's `onSuccess` instead of invalidating
 * `getGetRouteQueryKey`/`getListRoutesQueryKey` by hand, so a future mutation can't forget the
 * bulk key.
 */
export function invalidateRouteQueries(
  queryClient: QueryClient,
  teamSlug: string,
  routeSlug?: string
): void {
  for (const queryKey of routeQueryKeys(teamSlug, routeSlug)) {
    void queryClient.invalidateQueries({ queryKey })
  }
  refreshRideTemplates(queryClient, teamSlug)
}

/**
 * The keys {@link invalidateRouteQueries} invalidates, each matching every params variant: for the
 * change channel, which merges the keys of a burst of signals into one invalidation
 * (`changeInvalidation.ts`).
 */
export function routeQueryKeys(teamSlug: string, routeSlug?: string): QueryKey[] {
  return [
    ...(routeSlug
      ? [
          getGetRouteQueryKey(teamSlug, routeSlug),
          getGetRouteRetouchOfferQueryKey(teamSlug, routeSlug),
        ]
      : []),
    getListRoutesQueryKey(teamSlug),
    getCountRoutesQueryKey(teamSlug),
    getGetRoutesBoundsQueryKey(teamSlug),
    getListAllRoutesQueryKey(),
    getCountAllRoutesQueryKey(),
    getGetAllRoutesBoundsQueryKey(),
    getGetRoutesBulkQueryKey(teamSlug),
    // « Nouveaux parcours » and the rides-without-a-route tile.
    getGetTeamDashboardQueryKey(teamSlug),
  ]
}

import type { QueryClient } from '@tanstack/react-query'
import { prefetchEntityTeam, useEntityTeam } from '@/lib/entityTeam'
import {
  useGetTrip,
  prefetchGetTripQuery,
  getGetTripQueryKey,
  useGetTripWeather,
  prefetchGetTripWeatherQuery,
} from '@/api/endpoints/trips/trips'
import { useGetRoute, prefetchGetRouteQuery } from '@/api/endpoints/routes/routes'
import { stageRouteSlug } from './tripDetailData'
import { TRIP_WEATHER_REQUEST } from './tripDetailData'
import type { TripDto } from '@/api/dto'
import { underFormerTeamSlug } from '@/config/guardTeam'
import { paths } from '@/config/paths'
import type { RouteParams } from '@/config/routes.types'

/**
 * The one description of what the stage fullscreen map screen reads, consumed two ways:
 * `StageFullscreenMapPage` calls {@link useStageMapData} for the query results, the `stage-map`
 * route in `routes.config.ts` calls {@link prefetchStageMap} for the same data server-side. Same
 * contract as `pages/route/routeDetailData.ts`'s `route-map` — a strict subset of `stage-detail`
 * (team + trip + the trip's weather + the stage's route, no GPS export options, no comments), so it
 * reuses {@link stageRouteSlug} from `tripDetailData.ts` instead of re-deriving the lookup, and the
 * weather's request options of `tripDetailData.ts` (same key as the stage's page). The weather
 * feeds the stage's Météo mode (ledger WEB-118). Public route: no team-scoped auth gate,
 * unconditional prefetch.
 */

/**
 * Every query `StageFullscreenMapPage` itself owns, returned as the raw query results so the page
 * keeps using `.data` / `.isLoading` directly.
 */
export function useStageMapData(teamSlug?: string, tripSlug?: string, stageSlug?: string) {
  const trip = useGetTrip(teamSlug!, tripSlug!, {
    query: { enabled: !!teamSlug && !!tripSlug },
  })
  // Behind the trip, only when it says the team answers the reader (docs/LEDGER_*.md WEB-166).
  const team = useEntityTeam(teamSlug, trip.data?.team)

  const routeSlug = stageRouteSlug(trip.data, stageSlug)

  // `routeSlug ?? ''` keeps the hook call unconditional (consistent hook order); `enabled` is what
  // actually gates the fetch.
  const route = useGetRoute(teamSlug!, routeSlug ?? '', {
    query: { enabled: !!teamSlug && !!routeSlug },
  })

  // The trip's weather, of which the map shows this stage's leg in the Météo mode (WEB-118).
  const weather = useGetTripWeather(teamSlug!, tripSlug!, {
    query: { enabled: !!teamSlug && !!tripSlug },
    request: TRIP_WEATHER_REQUEST,
  })

  return { team, trip, route, routeSlug, weather }
}

/**
 * Server-side counterpart of {@link useStageMapData}, in two phases like `tripDetailData.ts`'s
 * `prefetchTripDetail`: the route slug only exists once the trip query has resolved into the
 * cache; the weather only needs the slugs, so it rides in the first. No GPS export options here —
 * this screen mounts no export menu, unlike stage detail. The colour mode (`?color=`) reads nothing.
 */
export async function prefetchStageMap(
  queryClient: QueryClient,
  teamSlug: string,
  tripSlug: string,
  stageSlug: string
): Promise<void> {
  await Promise.all([
    prefetchGetTripQuery(queryClient, teamSlug, tripSlug),
    // Read from the server's cache only, never the provider: safe to prefetch.
    prefetchGetTripWeatherQuery(queryClient, teamSlug, tripSlug, { request: TRIP_WEATHER_REQUEST }),
  ])
  const trip = queryClient.getQueryData<TripDto>(getGetTripQueryKey(teamSlug, tripSlug))
  const routeSlug = stageRouteSlug(trip, stageSlug)
  await Promise.all([
    prefetchEntityTeam(queryClient, teamSlug, trip?.team),
    routeSlug ? prefetchGetRouteQuery(queryClient, teamSlug, routeSlug) : Promise.resolve(),
  ])
}

/**
 * The `stage-map` route's `dataRedirect` (docs/LEDGER_*.md WEB-378): a stage the trip does not have, or
 * that names no route, has no map, and its page says so. Reads only the trip {@link prefetchStageMap}
 * cached; without it, or when the route is named but was not read, `StageFullscreenMapPage` decides.
 * The query string (`?color=`) means nothing on the stage's page: dropped.
 */
export function stageMapDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  if (!params.teamSlug || !params.tripSlug || !params.stageSlug) return undefined
  const trip = queryClient.getQueryData<TripDto>(
    getGetTripQueryKey(params.teamSlug, params.tripSlug)
  )
  if (!trip || stageRouteSlug(trip, params.stageSlug)) return undefined
  if (underFormerTeamSlug(queryClient, params.teamSlug)) return undefined
  return paths.stage(params.teamSlug, trip.slug, params.stageSlug)
}

import { useMemo } from 'react'
import { LIST_REQUEST } from '@/lib/listQuery'
import type { QueryClient } from '@tanstack/react-query'
import { prefetchEntityTeam, useEntityTeam } from '@/lib/entityTeam'
import {
  useGetTrip,
  prefetchGetTripQuery,
  getGetTripQueryKey,
  useGetTripWeather,
  prefetchGetTripWeatherQuery,
  getGetTripWeatherQueryKey,
  prefetchGetTripParticipantsQuery,
} from '@/api/endpoints/trips/trips'
import { useGetRoute, prefetchGetRouteQuery } from '@/api/endpoints/routes/routes'
import {
  listTripStageComments,
  getListTripStageCommentsQueryKey,
} from '@/api/endpoints/trip-stage-comments/trip-stage-comments'
import {
  listTripComments,
  getListTripCommentsQueryKey,
} from '@/api/endpoints/trip-comments/trip-comments'
import { prefetchMemberComments, prefetchRoutesBulkChunked } from '@/config/prefetchHelpers'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import {
  groupParticipantFiltersAlias,
  groupParticipantFiltersSchema,
  participantsPageParams,
} from '@/hooks/filters/groupParticipantFilters'
import type { RouteDetailDto, TripStageDto, TripDto } from '@/api/dto'
import { Status } from '@/api/dto'
import { stageIsOver } from '@/utils/publicationEnd'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import type { RouteParams } from '@/config/routes.types'
import { underFormerTeamSlug } from '@/config/guardTeam'
import { paths } from '@/config/paths'
import { prefetchGetAvailableServicesQuery } from '@/api/endpoints/gps-services/gps-services'
import { useAuthStore } from '@/store/authStore'
import { tripMapStages } from './tripMapStages'

/**
 * The one description of what the trip detail screen reads, consumed two ways: `TripDetailPage`
 * calls {@link useTripDetailData} for the query results, the `trip-detail` route in
 * `routes.config.ts` calls {@link prefetchTripDetail} for the same data server-side. Describing it
 * twice is what this file exists to prevent: a divergence doesn't break anything visibly, it just
 * yields a different query key, so the client refetches after hydration and only
 * the prefetch audit of
 * `e2e/routes-render.e2e.ts` notices.
 *
 * Its own module rather than exports of `TripDetailPage.tsx`: `routes.config.ts` is imported
 * eagerly and must not pull the page (or the lazily-loaded `RoutesMapView`) out of its own chunk
 * (same contract as `pages/ride/rideDetailData.ts`).
 */

/**
 * The route slug(s) of this trip, deduped and **sorted** — the order is canonical because the slug
 * array goes into `useRoutesBulk`'s query key: the routes of its map (`tripMapStages`: every stage's
 * route, or the trip's own without stages). One set for three call sites: the page (a lone route's
 * map, WEB-324), `RoutesMapView` (which derives this exact set from its items, sort included) and
 * the prefetch (`prefetchRoutesBulkChunked` dedupes and sorts too): one key, one `/routes/bulk`
 * request.
 */
export function tripRouteSlugs(trip: TripDto | undefined): string[] {
  const slugs = tripMapStages(trip).items.map((item) => item.routeSlug!)
  return Array.from(new Set(slugs)).sort()
}

/**
 * The lone route of a trip drawn like a solo ride (docs/LEDGER_*.md WEB-324, WEB-79): a trip of one
 * stage that has a route (`stage` set, even when the trip has its own route: with stages, the
 * trip's own counts for nothing, WEB-329), or a trip without stages riding its own route (`stage`
 * absent). Anything else — several stages, none with a route — keeps the overview map.
 */
export function soloTripRoute(
  trip: TripDto | undefined
): { routeSlug: string; stage?: TripStageDto } | undefined {
  if (!trip) return undefined
  const stages = trip.stages ?? []
  if (stages.length === 0) return trip.routeSlug ? { routeSlug: trip.routeSlug } : undefined
  const only = stages[0]
  if (stages.length === 1 && only.route?.slug) {
    return { routeSlug: only.route.slug, stage: only }
  }
  return undefined
}

/**
 * The route slug for a given stage, looked up inside its parent trip's own stages. Undefined when
 * the trip hasn't resolved yet, the stage doesn't exist, or the stage has no route. One lookup for
 * the page, its prefetch and the stage's map (`stageMapData.ts`): a divergence would server-render
 * the wrong route, or none.
 */
export function stageRouteSlug(
  trip: TripDto | undefined,
  stageSlug: string | undefined
): string | undefined {
  return trip?.stages?.find((s) => s.slug === stageSlug)?.route?.slug
}

/**
 * « Parcours à venir » on a stage (docs/LEDGER_*.md WEB-346), the rule of a ride's group
 * (`routeToCome`, WEB-253): a published trip, a stage still to come, and no route yet. A trip needs a
 * team that works with routes (the page leaves otherwise), so that is not asked again.
 */
export function stageRouteToCome(
  trip: Pick<TripDto, 'status'>,
  stage: TripStageDto,
  now: number = Date.now()
): boolean {
  return trip.status === Status.PUBLISHED && !stage.route?.slug && !stageIsOver(stage, now)
}

/**
 * The weather's request options, one object for the hooks and the prefetches of the trip and the
 * stage pages. No toast: the blocks say « unavailable, retry » in place, as for a ride.
 */
export const TRIP_WEATHER_REQUEST = { skipErrorToast: true } as const

/**
 * After the trip changes (stages, their times, speeds or routes, status), its forecast reads
 * different passages: the weather is its own query key (`…/weather` is not a prefix match of the
 * trip's), so it is invalidated explicitly, next to the trip.
 */
export function invalidateTripWeather(
  queryClient: QueryClient,
  teamSlug: string,
  tripSlug: string
): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: getGetTripWeatherQueryKey(teamSlug, tripSlug) })
}

/**
 * Every query `TripDetailPage` itself owns, returned as the raw query results so the page keeps
 * using `.data` / `.isLoading` / `.error` / `.refetch` directly in its `QueryStateBoundary`.
 *
 * It also reads the trip's routes in full (`routes`, `routesBySlug`) for a trip drawn like a solo
 * ride (docs/LEDGER_*.md WEB-324): on the very key `RoutesMapView` reads for the overview map and
 * `prefetchTripDetail` prefetches (`tripRouteSlugs`), so the three share one request and nothing
 * is read again after hydration. It serves the fullscreen map of a trip without stages
 * (`TripFullscreenMapPage`, route `trip-map`) too: same hook, and {@link prefetchTripMap}.
 *
 * On a stage's address (`stage-detail`, docs/LEDGER_*.md WEB-329) `stageRoute` is that stage's
 * route read on its own, as the stage's page always did (`useGetRoute`, read again when the change
 * channel signals its new elevation); the bulk stays read in every view.
 *
 * Auth deliberately stays out: the page reads it through `useAuth()`, the prefetch through
 * `useAuthStore.getState()` (the server can't use the hook), so no shared hook can hold it.
 */
export function useTripDetailData(teamSlug?: string, tripSlug?: string, stageSlug?: string) {
  const trip = useGetTrip(teamSlug!, tripSlug!, {
    query: { enabled: !!teamSlug && !!tripSlug },
  })
  // Behind the trip, only when it says the team answers the reader (docs/LEDGER_*.md WEB-166).
  // Never waited for to draw (docs/LEDGER_*.md WEB-326): read on the trip's error only, to send
  // a member back to the team when it switched the module off (WEB-230).
  const team = useEntityTeam(teamSlug, trip.data?.team, !!trip.error)
  // Each stage card's weather line (docs/LEDGER_*.md API-76).
  const weather = useGetTripWeather(teamSlug!, tripSlug!, {
    query: { enabled: !!teamSlug && !!tripSlug },
    request: TRIP_WEATHER_REQUEST,
  })

  // Memoized on the slugs' own values, so the request stays stable across unrelated renders.
  const slugsKey = tripRouteSlugs(trip.data).join(',')
  const slugs = useMemo(() => (slugsKey ? slugsKey.split(',') : []), [slugsKey])
  const routes = useRoutesBulk(teamSlug!, { slug: slugs })
  const routesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of routes.data?.routes ?? []) map.set(route.slug, route)
    return map
  }, [routes.data])

  // `routeSlug ?? ''` keeps the hook call unconditional (consistent hook order); `enabled` is what
  // actually gates the fetch.
  const stageRoute = useGetRoute(teamSlug!, stageRouteSlug(trip.data, stageSlug) ?? '', {
    query: { enabled: !!teamSlug && !!stageRouteSlug(trip.data, stageSlug) },
  })

  return { team, trip, weather, routes, routesBySlug, stageRoute }
}

/**
 * Server-side counterpart of {@link useTripDetailData}, in two phases: the routes bulk needs the
 * trip's own `routeSlug`/stages, which only exist once the trip query has resolved into the cache.
 *
 * It covers more than the hook does, on purpose: comments are fetched by `CommentSection`, which
 * `TripDetailPage` mounts, not the page itself.
 * Comments are additionally conditional on the trip's `permissions.canComment`, and the
 * participants on its `canSeeParticipants`, as are the participants `ParticipantsSection` lists, at the search and
 * page the URL asks for (`?q=`/`?p=`) — the ride page's rule (docs/LEDGER_*.md WEB-155).
 */
export async function prefetchTripDetail(
  queryClient: QueryClient,
  teamSlug: string,
  tripSlug: string,
  url: URL,
  /** `stage-detail`: the trip opened on that stage (docs/LEDGER_*.md WEB-329). */
  stageSlug?: string
): Promise<void> {
  await Promise.all([
    prefetchGetTripQuery(queryClient, teamSlug, tripSlug),
    // Read from the server's cache only, never the provider: safe to prefetch.
    prefetchGetTripWeatherQuery(queryClient, teamSlug, tripSlug, { request: TRIP_WEATHER_REQUEST }),
  ])

  const trip = queryClient.getQueryData<TripDto>(getGetTripQueryKey(teamSlug, tripSlug))
  const filters = readUrlFilters(url.searchParams, {
    schema: groupParticipantFiltersSchema,
    alias: groupParticipantFiltersAlias,
  })
  // The stage the address names: its thread and its route follow it, as the page's `shown` will.
  // An unknown stage shows « Tous », so the trip's own thread is read.
  const stage = stageSlug ? trip?.stages?.find((s) => s.slug === stageSlug) : undefined
  const routeSlug = stage ? stageRouteSlug(trip, stage.slug) : undefined
  await Promise.all([
    // Only when the trip says the team answers the reader (docs/LEDGER_*.md WEB-166).
    prefetchEntityTeam(queryClient, teamSlug, trip?.team),
    stage
      ? prefetchMemberComments(
          queryClient,
          teamSlug,
          stage.slug,
          listTripStageComments,
          getListTripStageCommentsQueryKey,
          stage.permissions.canComment
        )
      : prefetchMemberComments(
          queryClient,
          teamSlug,
          tripSlug,
          listTripComments,
          getListTripCommentsQueryKey,
          trip?.permissions.canComment
        ),
    routeSlug ? prefetchGetRouteQuery(queryClient, teamSlug, routeSlug) : Promise.resolve(),
    prefetchRoutesBulkChunked(queryClient, teamSlug, tripRouteSlugs(trip)),
    // The « GPS » of the chosen stage and of the header, and the stage cards' route actions
    // (« Envoyer vers… »), read the services for a signed-in reader, as a ride's group cards do
    // (docs/LEDGER_*.md WEB-155).
    useAuthStore.getState().isAuthenticated
      ? prefetchGetAvailableServicesQuery(queryClient)
      : Promise.resolve(queryClient),
    // Nobody yet included: the section is drawn all the same (WEB-346).
    trip?.permissions.canSeeParticipants
      ? prefetchGetTripParticipantsQuery(
          queryClient,
          teamSlug,
          tripSlug,
          participantsPageParams(filters.search, filters.page),
          { request: LIST_REQUEST }
        )
      : Promise.resolve(queryClient),
  ])
}

/**
 * Server-side counterpart of the fullscreen map of a trip without stages (`trip-map`, ledger
 * WEB-324): the trip's keys minus what only the page's children read — no comments, participants
 * or GPS services; its colour mode (`?color=`) is presentation and reads nothing.
 */
export async function prefetchTripMap(
  queryClient: QueryClient,
  teamSlug: string,
  tripSlug: string
): Promise<void> {
  await Promise.all([
    prefetchGetTripQuery(queryClient, teamSlug, tripSlug),
    // Read from the server's cache only, never the provider: safe to prefetch.
    prefetchGetTripWeatherQuery(queryClient, teamSlug, tripSlug, { request: TRIP_WEATHER_REQUEST }),
  ])
  const trip = queryClient.getQueryData<TripDto>(getGetTripQueryKey(teamSlug, tripSlug))
  await Promise.all([
    prefetchEntityTeam(queryClient, teamSlug, trip?.team),
    prefetchRoutesBulkChunked(queryClient, teamSlug, tripRouteSlugs(trip)),
  ])
}

/**
 * The `trip-map` route's `dataRedirect` (WEB-324): only a trip without stages, riding its own route,
 * has this map — a trip of one stage has its stage's (`stage-map`), a trip of several has none —, so
 * any other is sent to its page. Reads only the trip `prefetchTripMap` cached; without it (a
 * private team rendered anonymously), `undefined`, and `TripFullscreenMapPage` leaves on the
 * client. The query string (`?color=`) means nothing on the trip's page: dropped.
 */
export function tripMapDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  if (!params.teamSlug || !params.tripSlug) return undefined
  const trip = queryClient.getQueryData<TripDto>(
    getGetTripQueryKey(params.teamSlug, params.tripSlug)
  )
  if (!trip || (!trip.stages?.length && trip.routeSlug)) return undefined
  if (underFormerTeamSlug(queryClient, params.teamSlug)) return undefined
  return paths.trip(params.teamSlug, trip.slug)
}

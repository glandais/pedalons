import { LIST_REQUEST } from '@/lib/listQuery'
import { useMemo } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import { prefetchEntityTeam, useEntityTeam } from '@/lib/entityTeam'
import {
  useGetRide,
  prefetchGetRideQuery,
  getGetRideQueryKey,
  useGetRideWeather,
  prefetchGetRideWeatherQuery,
  getGetRideWeatherQueryKey,
  prefetchGetRideParticipantsQuery,
  useGetRideStories,
  getGetRideStoriesQueryKey,
  prefetchGetRideStoriesQuery,
} from '@/api/endpoints/rides/rides'
import {
  listRideComments,
  getListRideCommentsQueryKey,
} from '@/api/endpoints/ride-comments/ride-comments'
import { prefetchGetAvailableServicesQuery } from '@/api/endpoints/gps-services/gps-services'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import {
  groupParticipantFiltersAlias,
  groupParticipantFiltersSchema,
  groupParticipantsParams,
  participantsPageParams,
} from '@/hooks/filters/groupParticipantFilters'
import { ownLeg, soloGroup } from '@/utils/soloGroup'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { prefetchMemberComments, prefetchRoutesBulkChunked } from '@/config/prefetchHelpers'
import { useAuthStore } from '@/store/authStore'
import { Status, type RideDto, type RideGroupDto, type RouteDetailDto } from '@/api/dto'
import type { RouteParams } from '@/config/routes.types'
import { underFormerTeamSlug } from '@/config/guardTeam'
import { paths } from '@/config/paths'

// The solo-ride predicates (ledger WEB-79), one import for the ride's and the group's pages.
export { soloGroup, leavesGroupPage, ownLeg } from '@/utils/soloGroup'

/**
 * The one description of what the ride detail screen reads, consumed two ways: `RideDetailPage`
 * calls {@link useRideDetailData} for the query results, the `ride-detail` route in
 * `routes.config.ts` calls {@link prefetchRideDetail} for the same data server-side. Describing it
 * twice is what this file exists to prevent: a divergence doesn't break anything visibly, it just
 * yields a different query key, so the client refetches after hydration and only
 * the prefetch audit of
 * `e2e/routes-render.e2e.ts` notices.
 *
 * It also serves the solo ride's fullscreen map (`RideFullscreenMapPage`, route `ride-map`, ledger
 * WEB-118): same hook, and {@link prefetchRideMap}, the same keys minus what only the page's
 * children read — one module, two routes (docs/SSR-data-loading.md).
 *
 * Its own module rather than exports of `RideDetailPage.tsx`: `routes.config.ts` is imported
 * eagerly and must not pull the page out of its lazy chunk (same contract as
 * `pages/home/nextRideParams.ts` and `components/common/placeSelectParams.ts`).
 */

/**
 * Every group's route, deduped and **sorted** — the order is canonical because the slug array goes
 * into `useRoutesBulk`'s query key. A ride has no route of its own.
 *
 * One set for three call sites: the page (group asset links), `RoutesMapView` (which derives this
 * exact set from its `mapItems`, sort included) and the prefetch: one key, one `/routes/bulk`
 * request.
 */
export function rideRouteSlugs(ride: RideDto | undefined): string[] {
  if (!ride) return []
  const slugs = (ride.groups ?? []).map((g) => g.routeSlug).filter((s): s is string => !!s)
  return Array.from(new Set(slugs)).sort()
}

/**
 * Which group a ride of several shows (docs/LEDGER_*.md WEB-310): the URL's, else — at the ride's bare
 * URL — the reader's; `undefined` is « Tous ». One function for the page and the prefetch, so both
 * read the same participants key. A group the ride no longer has shows all of them (the page says so).
 * `?vue=tous` is how a registered reader stays on « Tous » at the bare URL.
 */
export function shownGroup(
  ride: RideDto | undefined,
  groupId: string | undefined,
  params: URLSearchParams
): RideGroupDto | undefined {
  const groups = ride?.groups ?? []
  if (groups.length < 2) return undefined
  if (groupId) return groups.find((g) => g.id === groupId)
  if (params.get('vue') === 'tous') return undefined
  return groups.find((g) => g.id === ride?.registeredGroupId)
}

/** « Tous » of a ride with several groups: the ride's URL, with the view that no registration overrides. */
export const allGroupsPath = (teamSlug: string, rideSlug: string) =>
  `${paths.ride(teamSlug, rideSlug)}?vue=tous`

/**
 * The weather's request options, one object for the hook and the prefetch. No toast: the block
 * says « unavailable, retry » in place, and a failing forecast must not shout over the ride.
 */
export const WEATHER_REQUEST = { skipErrorToast: true } as const

/** No toast: the section says it failed in place, and offers to read again. */
export const STORIES_REQUEST = { skipErrorToast: true } as const

/**
 * Whether what was written after the ride may be shown (docs/LEDGER_*.md API-347): to who may see
 * the names, on a published ride. No clock here: what the server rendered must hydrate as it is.
 */
export function showsStories(ride: RideDto | undefined): boolean {
  return !!ride?.permissions.canSeeParticipants && ride.status === Status.PUBLISHED
}

/**
 * Whether it is asked for: once a group has left too — the backend refuses everyone else. For the
 * fetch and the prefetch only.
 */
export function readsStories(ride: RideDto | undefined, now: number): boolean {
  return showsStories(ride) && (ride?.groups ?? []).some((g) => Date.parse(g.startAt) < now)
}

/**
 * The ride page's own read, apart from {@link useRideDetailData}: the fullscreen maps share that one
 * and show no text. What is already cached (the server's render) stays live even where the reader's
 * clock, running behind, says no group has left.
 */
export function useRideStories(teamSlug?: string, rideSlug?: string, ride?: RideDto) {
  const queryClient = useQueryClient()
  const cached =
    queryClient.getQueryData(getGetRideStoriesQueryKey(teamSlug!, rideSlug!)) !== undefined
  return useGetRideStories(teamSlug!, rideSlug!, {
    query: {
      enabled:
        !!teamSlug &&
        !!rideSlug &&
        (readsStories(ride, Date.now()) || (cached && showsStories(ride))),
    },
    request: STORIES_REQUEST,
  })
}

/**
 * After the ride changes (time, groups, route, status), its forecast reads different passages:
 * the weather is its own query key (`…/weather` is not a prefix match of the ride's), so it is
 * invalidated explicitly, next to the ride.
 */
export function invalidateRideWeather(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string
): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: getGetRideWeatherQueryKey(teamSlug, rideSlug) })
}

/**
 * Every query `RideDetailPage` itself owns, returned as the raw query results so the page keeps
 * using `.data` / `.isLoading` / `.error` / `.refetch` directly in its `QueryStateBoundary`.
 *
 * Auth deliberately stays out: the page reads it through `useAuth()`, the prefetch through
 * `useAuthStore.getState()` (the server can't use the hook), so no shared hook can hold it.
 */
export function useRideDetailData(teamSlug?: string, rideSlug?: string) {
  const ride = useGetRide(teamSlug!, rideSlug!, {
    query: { enabled: !!teamSlug && !!rideSlug },
  })
  // Only when the ride says the team answers the reader (docs/LEDGER_*.md WEB-166): the page itself
  // renders from the ride's embedded summary; the team is the breadcrumb's and the nav's. A refused
  // ride reads it too, so the page can tell a module switched off from a missing ride (WEB-332).
  const team = useEntityTeam(teamSlug, ride.data?.team, !!ride.error)

  // Independent of the ride: same slugs, so it starts with it (and is prefetched in phase 1).
  // Fetched even for a ride that turns out finished or cancelled — the server answers
  // OUT_OF_RANGE without reading anything, and gating on the ride would split the waterfall.
  const weather = useGetRideWeather(teamSlug!, rideSlug!, {
    query: { enabled: !!teamSlug && !!rideSlug },
    request: WEATHER_REQUEST,
  })

  // Memoized on the slugs' own values, so the request stays stable across unrelated renders.
  const slugsKey = rideRouteSlugs(ride.data).join(',')
  const slugs = useMemo(() => (slugsKey ? slugsKey.split(',') : []), [slugsKey])

  // No `geometry: false` here: `RoutesMapView` (rendered alongside, on the same non-empty
  // condition) fetches this exact slug set with full geometry anyway, so asking for metadata only
  // would just add a second, redundant request instead of sharing its cache entry.
  const routes = useRoutesBulk(teamSlug!, { slug: slugs })

  const routesBySlug = useMemo(() => {
    const map = new Map<string, RouteDetailDto>()
    for (const route of routes.data?.routes ?? []) {
      map.set(route.slug, route)
    }
    return map
  }, [routes.data])

  // A solo ride's page is its group's (ledger WEB-79): the group and its leg, from what is read.
  const solo = soloGroup(ride.data)
  const soloLeg = solo && ride.data ? ownLeg(ride.data, weather.data) : undefined

  return { team, ride, weather, routes, routesBySlug, soloGroup: solo, soloLeg }
}

/**
 * Server-side counterpart of {@link useRideDetailData}, in two phases: the routes bulk needs the
 * ride's groups, which only exist once the ride query has resolved into the cache. The weather
 * only needs the slugs, so it rides in the first phase — the endpoint reads the server's cache and
 * never calls the provider (docs/plans/archive/2026-10-05-weather.md §1), so prefetching it is safe.
 *
 * It covers more than the hook does, on purpose: comments and GPS services are fetched by children
 * the page mounts (`CommentSection`, the export menu), not by the page itself — both conditional,
 * comments on the ride's `permissions.canComment`, services on being signed in, exactly as those
 * children are. The team waits for the ride too: it is read only when the ride's summary says the
 * team answers the reader (`prefetchEntityTeam`). A solo
 * ride's page lists its group's participants inline (ledger WEB-79): their first page — or the one
 * `?q=`/`?p=` asks for — is one request, under the key `groupParticipantsParams` builds for the
 * list, and it waits for phase 2 because the group is only known once the ride is read. A ride of
 * several groups lists the participants of the group it shows (`shownGroup`: the URL's, else the
 * reader's), or the whole ride's on « Tous » — the same page serves the ride's and a group's URL
 * (WEB-310), so `groupId` is the group route's.
 */
export async function prefetchRideDetail(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  url: URL,
  groupId?: string
): Promise<void> {
  await Promise.all([
    prefetchGetRideQuery(queryClient, teamSlug, rideSlug),
    prefetchGetRideWeatherQuery(queryClient, teamSlug, rideSlug, { request: WEATHER_REQUEST }),
  ])

  const ride = queryClient.getQueryData<RideDto>(getGetRideQueryKey(teamSlug, rideSlug))
  const listed = soloGroup(ride) ?? shownGroup(ride, groupId, url.searchParams)
  const filters = readUrlFilters(url.searchParams, {
    schema: groupParticipantFiltersSchema,
    alias: groupParticipantFiltersAlias,
  })
  await Promise.all([
    // Behind the ride, never beside it: a private team's public ride is read by link with the team
    // closed (docs/LEDGER_*.md WEB-166).
    prefetchEntityTeam(queryClient, teamSlug, ride?.team),
    prefetchMemberComments(
      queryClient,
      teamSlug,
      rideSlug,
      listRideComments,
      getListRideCommentsQueryKey,
      ride?.permissions.canComment
    ),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideRouteSlugs(ride)),
    readsStories(ride, Date.now())
      ? prefetchGetRideStoriesQuery(queryClient, teamSlug, rideSlug, { request: STORIES_REQUEST })
      : Promise.resolve(queryClient),
    useAuthStore.getState().isAuthenticated
      ? prefetchGetAvailableServicesQuery(queryClient)
      : Promise.resolve(queryClient),
    (ride?.groups?.length ?? 0) > 0 && ride?.permissions.canSeeParticipants
      ? prefetchGetRideParticipantsQuery(
          queryClient,
          teamSlug,
          rideSlug,
          listed
            ? groupParticipantsParams(listed.id, filters)
            : participantsPageParams(filters.search, filters.page),
          { request: LIST_REQUEST }
        )
      : Promise.resolve(queryClient),
  ])
}

/**
 * Server-side counterpart of {@link useRideDetailData} for a ride's fullscreen map — the solo
 * ride's (`ride-map`, WEB-118) and a group's (`ride-group-map`, WEB-117, through
 * `prefetchRideGroupMap`): the ride page's reads under their own keys — team, ride and weather, then
 * the routes bulk the ride and its groups name. A map mounts no comments, participant list or export
 * menu, so none of them is prefetched; its colour mode (`?color=`) is presentation and reads nothing.
 */
export async function prefetchRideMap(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string
): Promise<void> {
  await Promise.all([
    prefetchGetRideQuery(queryClient, teamSlug, rideSlug),
    prefetchGetRideWeatherQuery(queryClient, teamSlug, rideSlug, { request: WEATHER_REQUEST }),
  ])
  const ride = queryClient.getQueryData<RideDto>(getGetRideQueryKey(teamSlug, rideSlug))
  await Promise.all([
    prefetchEntityTeam(queryClient, teamSlug, ride?.team),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideRouteSlugs(ride)),
  ])
}

/**
 * The `ride-map` route's `dataRedirect` (WEB-118): only a solo ride has this map — its page draws
 * its one group's route (WEB-79) —, so a ride with no group or several is sent to its page (its
 * groups' maps are on their own pages), and so is a solo ride that names no route (WEB-378). A route
 * named but not read is a failure, not a reason to leave: the page decides. Reads only the ride `prefetchRideMap` cached; without it
 * (a private team rendered anonymously), `undefined`, and `RideFullscreenMapPage` leaves on the
 * client. The query string (`?color=`) means nothing on the ride's page: dropped.
 */
export function rideMapDataRedirect(
  queryClient: QueryClient,
  params: RouteParams
): string | undefined {
  if (!params.teamSlug || !params.rideSlug) return undefined
  const ride = queryClient.getQueryData<RideDto>(
    getGetRideQueryKey(params.teamSlug, params.rideSlug)
  )
  if (!ride || soloGroup(ride)?.routeSlug) return undefined
  if (underFormerTeamSlug(queryClient, params.teamSlug)) return undefined
  return paths.ride(params.teamSlug, ride.slug)
}

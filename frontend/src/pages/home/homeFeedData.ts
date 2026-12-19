import { useCallback, useMemo, useState } from 'react'
import { useQueryClient, type QueryClient } from '@tanstack/react-query'
import {
  useListAllPublications,
  listAllPublications,
  getListAllPublicationsQueryKey,
  prefetchListAllPublicationsQuery,
} from '@/api/endpoints/publications/publications'
import {
  getListMyParticipationsQueryKey,
  prefetchListMyParticipationsQuery,
} from '@/api/endpoints/users/users'
import { useGetEvents, prefetchGetEventsQuery } from '@/api/endpoints/calendar/calendar'
import { useListTeams, prefetchListTeamsQuery } from '@/api/endpoints/teams/teams'
import { isSingleTeam } from '@/config/appConfig'
import { homeTypeFilters } from '@/lib/teamModules'
import type { PublicationFilterValue as FeedKind } from '@/hooks/filters/publicationFilters'
import { prefetchGetAvailableServicesQuery } from '@/api/endpoints/gps-services/gps-services'
import { prefetchListMyInvitationsQuery } from '@/api/endpoints/invitations/invitations'
import { MinRole, type ListMyParticipationsParams } from '@/api/dto'
import { useAuth } from '@/hooks/useAuth'
import { useUrlFilters, readUrlFilters } from '@/hooks/useUrlFilters'
import { usePaginatedQuery } from '@/hooks/usePaginatedQuery'
import { useHydrated } from '@/hooks/useHydrated'
import { useMembershipDefault } from '@/hooks/useMembershipDefault'
import { useMyParticipations } from '@/hooks/useMyParticipations'
import {
  makeHomeFiltersSchema,
  homeFiltersAlias,
  homeFiltersAlwaysSerialize,
} from '@/hooks/filters/homeFilters'
import { publicationApiParams } from '@/hooks/filters/publicationFilters'
import { membershipToMinRole, type MembershipFilterValue } from '@/hooks/filters/membership'
import { prefetchPageWindow, resolveMembershipDefault } from '@/config/prefetchHelpers'
import { useAuthStore } from '@/store/authStore'
import { hourAlignedNowIso } from '@/utils/nowIso'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { NEXT_RIDE_PARAMS } from './nextRideParams'

/**
 * The one description of what the home feed reads, consumed two ways: `HomePage` calls
 * {@link useHomeFeedData} for the query results, the `home` route in `routes.config.ts` calls
 * {@link prefetchHomeFeed} for the same data server-side. Same contract as
 * `pages/route/routeListData.ts` — its own module so `routes.config.ts`, which imports it eagerly,
 * doesn't pull `HomePage` out of its lazy chunk.
 *
 * Two things have to agree byte-for-byte across the two sides:
 * - the hour — the `from` boundary of "ma prochaine sortie" and of « Cette semaine » (the feed's
 *   « À venir » is `when=UPCOMING`, no clock in its key). The prefetch computes it once
 *   (`hourAlignedNowIso()`); the server render and the hydration read it back from the prefetched
 *   query ({@link useHomeNowIso}). Computed on each side, it differed when the hour turned in
 *   between, and React threw #418 (docs/LEDGER_*.md WEB-341).
 * - the membership default that seeds `makeHomeFiltersSchema` — `useMembershipDefault` client-side
 *   (a `useListTeams` probe), `resolveMembershipDefault` server-side (its prefetch-then-read
 *   counterpart). Different mechanisms by construction, so this stays out of the shared hook,
 *   exactly as auth stays out of `rideDetailData.ts`.
 */

/**
 * « Mes équipes » on the member home: the teams the user belongs to, with their role and the
 * per-team counters (`upcomingRideCount`, `upcomingTripCount`, `recentPostCount`) the activity
 * line is built from — computed per page by the backend (`TeamStatsRepository`), never per row.
 * The organizer quick actions are derived from the same rows.
 */
export const MY_TEAMS_PARAMS = { minRole: MinRole.MEMBER, page: 0, size: 20 } as const

/** The one team of a single-team site, read by a reader who has no team of their own listed. */
const SINGLE_TEAM_PARAMS = { page: 0, size: 1 } as const

/**
 * The kinds the feed's selector offers (docs/LEDGER_*.md WEB-331): the modules of the reader's
 * teams (the « my teams » listing, one query key with the home's), else, on a single-team site,
 * those of its team. Every kind when that cannot be told — a visitor of a multi-team site, a list
 * cut at its first page, a private team the public listing does not show — and on a multi-team
 * site whose feed is not restricted to the reader's teams (`membership` « all »): other teams'
 * publications are listed there too.
 */
export function useHomeFeedKinds(current: FeedKind, membership: MembershipFilterValue): FeedKind[] {
  const { isAuthenticated } = useAuth()
  const singleTeam = isSingleTeam()
  const scoped = singleTeam || membership !== 'all'
  const mine = useListTeams(MY_TEAMS_PARAMS, {
    query: { enabled: isAuthenticated && scoped },
  }).data
  const mineKnown = !!mine && mine.teams.length > 0 && mine.total <= mine.teams.length
  const site = useListTeams(SINGLE_TEAM_PARAMS, {
    query: { enabled: singleTeam && !mineKnown },
  }).data
  const teams = !scoped ? [] : mineKnown ? mine.teams : singleTeam && site ? site.teams : []
  return homeTypeFilters(teams, current)
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/**
 * « Cette semaine »: the user's calendar from the hour-aligned `now` to seven days later. Both
 * bounds derive from the one hour the SSR prefetch and the client share (see the note above) — a
 * local « today 00:00 » would differ between the server's zone and the visitor's.
 */
export function weekWindow(nowIso: string) {
  return { from: nowIso, to: new Date(new Date(nowIso).getTime() + WEEK_MS).toISOString() }
}

/**
 * The member home's own blocks, on top of {@link useHomeFeedData}: the week's events of all the
 * user's teams (one call) and their teams. Signed-in only; disabled for a visitor.
 */
export function useMemberHomeData(nowIso: string) {
  const { isAuthenticated } = useAuth()
  const week = useGetEvents(weekWindow(nowIso), { query: { enabled: isAuthenticated } })
  const teams = useListTeams(MY_TEAMS_PARAMS, { query: { enabled: isAuthenticated } })
  return { week, teams }
}

/** The schema/alias pair both readers must use — the page through the URL, the prefetch through `url.searchParams`. */
export function homeFeedFilterOptions(membershipDefault: MembershipFilterValue) {
  return { schema: makeHomeFiltersSchema(membershipDefault), alias: homeFiltersAlias } as const
}

/** The hour the home's prefetch used, read in the key of the participations it left in the cache. */
function prefetchedNowIso(queryClient: QueryClient): string | undefined {
  const query = queryClient.getQueryCache().find({
    queryKey: getListMyParticipationsQueryKey(NEXT_RIDE_PARAMS),
    exact: false, // Whatever its `from`: that is what we are after.
  })
  return (query?.queryKey[1] as ListMyParticipationsParams | undefined)?.from
}

/**
 * The hour the home's queries start from, frozen per mount: a `from` that changed on every render
 * would defeat the query cache.
 *
 * On the server and while hydrating, the prefetch's own (docs/LEDGER_*.md WEB-341). On any other
 * mount, the current one: the cache keeps an answer ten minutes, and coming back to the home at
 * 15:05 must not bring 14:00 back.
 */
function useHomeNowIso(): string {
  const queryClient = useQueryClient()
  const hydrated = useHydrated()
  const [nowIso] = useState(
    () => (hydrated ? undefined : prefetchedNowIso(queryClient)) ?? hourAlignedNowIso()
  )
  return nowIso
}

/**
 * Every query `HomePage` itself owns: the filtered feed page the URL asks for (plus the
 * neighbours `usePaginatedQuery` fetches ahead), and the signed-in visitor's next participations
 * for "ma prochaine sortie". Returns the filter state as `useUrlFilters` gives it (the page needs
 * the setters) plus the raw query results.
 */
export function useHomeFeedData() {
  const membershipDefault = useMembershipDefault()
  const filterOptions = useMemo(() => homeFeedFilterOptions(membershipDefault), [membershipDefault])

  const { filters, setFilters } = useUrlFilters({
    ...filterOptions,
    alwaysSerialize: homeFiltersAlwaysSerialize,
  })

  const nowIso = useHomeNowIso()

  const apiParams = useMemo(
    () => ({
      ...publicationApiParams(filters),
      minRole: membershipToMinRole[filters.membership],
    }),
    [filters]
  )

  const publications = useListAllPublications(apiParams, {
    query: LIST_QUERY,
    request: LIST_REQUEST,
  })

  const prefetchPage = useCallback(
    (page: number) => ({
      queryKey: getListAllPublicationsQueryKey({ ...apiParams, page }),
      queryFn: () => listAllPublications({ ...apiParams, page }, LIST_REQUEST),
    }),
    [apiParams]
  )

  const { totalPages } = usePaginatedQuery({
    page: filters.page,
    pageSize: filters.size,
    totalItems: publications.data?.total ?? 0,
    prefetchPage,
  })

  // "Ma prochaine sortie" — authenticated-only. Prefetched by the `home` route for a
  // session-carrying SSR request, so it's already in the initial HTML for a signed-in visitor
  // rather than rendering after hydration.
  const participations = useMyParticipations({ from: nowIso, ...NEXT_RIDE_PARAMS })

  const kinds = useHomeFeedKinds(filters.filter, filters.membership)

  return {
    membershipDefault,
    filters,
    setFilters,
    kinds,
    nowIso,
    publications,
    totalPages,
    participations,
  }
}

/**
 * Server-side counterpart of {@link useHomeFeedData}: resolves the feed the URL actually asks
 * for, filters and page included, the same way `HomePage` does — the membership probe feeds the
 * schema's default, the query string overrides it, and `publicationApiParams` projects the result.
 */
export async function prefetchHomeFeed(queryClient: QueryClient, url: URL): Promise<void> {
  const membershipDefault = await resolveMembershipDefault(queryClient)
  // A single-team site's selector reads its team's modules (`useHomeFeedKinds`).
  if (isSingleTeam() && !useAuthStore.getState().isAuthenticated) {
    await prefetchListTeamsQuery(queryClient, SINGLE_TEAM_PARAMS)
  }
  if (useAuthStore.getState().isAuthenticated) {
    // Once for both: the hour may turn while the first is awaited.
    const nowIso = hourAlignedNowIso()
    await prefetchListMyParticipationsQuery(queryClient, {
      from: nowIso,
      ...NEXT_RIDE_PARAMS,
    })
    await Promise.all([
      prefetchGetEventsQuery(queryClient, weekWindow(nowIso)),
      prefetchListTeamsQuery(queryClient, MY_TEAMS_PARAMS),
      // `NextRideCard`'s « Envoyer vers l'appareil » goes through `useGpsConnections()`.
      prefetchGetAvailableServicesQuery(queryClient),
      // The pending invitations: `PendingInvitationsBanner`, or `NoTeamWelcome` without a team
      // (WEB-193, WEB-194).
      prefetchListMyInvitationsQuery(queryClient),
    ])
  }
  const filters = readUrlFilters(url.searchParams, homeFeedFilterOptions(membershipDefault))
  const feedParams = {
    ...publicationApiParams(filters),
    minRole: membershipToMinRole[filters.membership],
  }
  await prefetchPageWindow(feedParams, (p) =>
    prefetchListAllPublicationsQuery(queryClient, p, { request: LIST_REQUEST })
  )
}

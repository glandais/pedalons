import { useQueries, type QueryClient } from '@tanstack/react-query'
import { useMemo } from 'react'
import { useGetTeam } from '@/api/endpoints/teams/teams'
import { useGetRide, prefetchGetRideQuery, getGetRideQueryKey } from '@/api/endpoints/rides/rides'
import { prefetchListPlacesQuery, prefetchGetPlaceQuery } from '@/api/endpoints/places/places'
import { placeSelectParams } from '@/components/common/placeSelectParams'
import { prefetchRoutesBulkChunked, prefetchTeamTags } from '@/config/prefetchHelpers'
import {
  ListViewMode,
  PublicationType,
  PublicationWhen,
  type ListPublicationsParams,
  type ListTemplatesParams,
  type PublicationListResponse,
  type RideTemplateListResponse,
  type RideDto,
  type RideRequest,
  type RideTemplateDto,
  type Status,
  type TeamDetailDto,
} from '@/api/dto'
import {
  getGetTemplateQueryKey,
  getListTemplatesQueryKey,
  prefetchGetTemplateQuery,
  prefetchListTemplatesQuery,
  useListTemplates,
} from '@/api/endpoints/ride-templates/ride-templates'
import {
  getListPublicationsQueryKey,
  prefetchListPublicationsQuery,
  useListPublications,
} from '@/api/endpoints/publications/publications'
import { LIST_QUERY, LIST_REQUEST } from '@/lib/listQuery'
import { teamAccess } from '@/lib/teamAccess'
import { paths } from '@/config/paths'
import { getGetMembersQueryOptions } from '@/api/endpoints/team-members/team-members'
import { useRoutesBulk } from '@/hooks/useRoutesBulk'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import { rideBaseFiltersAlias, rideBaseFiltersSchema } from '@/hooks/filters/rideBaseFilters'
import {
  BLANK_BASE,
  defaultTemplate,
  readCreateRideBase,
  readDateParam,
  rideCopyLosses,
  slugOfBase,
  type RideCopyKeep,
} from './rideBase'
import { instantToWallTime, optionalWallTime } from '@/utils/wallTime'

/**
 * The one description of what `CreateRidePage` and `EditRidePage` read, consumed two ways: the
 * pages call {@link useCreateRideFormData} / {@link useEditRideFormData} for the query results,
 * the `ride-new` and `ride-edit` routes in `routes.config.ts` call {@link prefetchRideFormPlaces}
 * / {@link prefetchEditRideForm} for the same data server-side. Describing it twice is what this
 * file exists to prevent: a divergence doesn't break anything visibly, it just yields a different
 * query key, so the client refetches after hydration and only the prefetch audit of
 * `e2e/routes-render.e2e.ts` notices.
 *
 * Its own module rather than exports of the pages: `routes.config.ts` is imported eagerly and must
 * not pull either page out of its lazy chunk.
 *
 * The team query itself is deliberately NOT covered here: both routes are wrapped in
 * `teamScopedPrefetch` in `routes.config.ts`, which already prefetches `GET /api/teams/{slug}` (and
 * gates the whole prefetch on authentication) — the shared machinery ~15 admin routes reuse. This
 * module only adds what's specific to the ride form itself.
 *
 * The form's departure weather (`useDepartureWeather`) is client-side only (`CLIENT_ONLY_QUERY`):
 * rate-limited per account, a function of the instant and read again while `UNAVAILABLE`, so it is
 * neither prefetched nor declared here (docs/LEDGER_*.md WEB-232).
 */

/**
 * The two `PlaceSelect` fields a ride form mounts (start and end), each querying its own
 * filtered place list before the visitor touches anything.
 *
 * Moved here verbatim from `routes.config.ts`, where it lived as a private helper — both `ride-new`
 * and `ride-edit` need it, and a screen-specific prefetch helper belongs next to the page it serves,
 * not in the route table.
 */
export async function prefetchRideFormPlaces(queryClient: QueryClient, teamSlug: string) {
  await Promise.all([
    prefetchListPlacesQuery(queryClient, teamSlug, placeSelectParams({ filterStart: true })),
    prefetchListPlacesQuery(queryClient, teamSlug, placeSelectParams({ filterEnd: true })),
  ])
}

/**
 * The places the edit form already has selected — the sheet seeds `startPlaceId`/`endPlaceId`
 * from the ride, and each `PlaceSelect` looks its own up by id to render a name rather than
 * an id. Nothing to open, nothing to click: both fire on the first paint.
 */
export function rideFormPlaceIds(ride: RideDto | undefined): string[] {
  return [ride?.startPlace?.id, ride?.endPlace?.id].filter((id): id is string => !!id)
}

/**
 * The routes the edit form summarises, one row per group — the sheet's own `useRoutesBulk` (`useRideFormDerived`),
 * deduped and **sorted** because the array goes into the query key.
 *
 * Deliberately not `rideRouteSlugs` from `rideDetailData.ts`: the editor asks for `geometry: false`
 * (only the name, distance, elevation gain and ends are shown), which changes the key — the same
 * slugs with geometry would prime an entry this screen never reads.
 */
export function rideFormGroupRouteSlugs(
  ride: { groups: { routeSlug?: string }[] } | undefined
): string[] {
  const slugs = (ride?.groups ?? []).map((g) => g.routeSlug).filter((s): s is string => !!s)
  return Array.from(new Set(slugs)).sort()
}

/**
 * Every query `CreateRidePage` itself owns, returned as the raw query result so the page keeps
 * reading `.data` / `.isLoading` directly.
 */
export function useCreateRideFormData(teamSlug?: string) {
  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
  return { team }
}

/** The templates the « Sur quelle base » screen lists, and the page the copy looks its template up in. */
export const BASE_TEMPLATES_PARAMS = { page: 0, size: 50 } as const satisfies ListTemplatesParams

export const RECENT_RIDES_PAGE_SIZE = 5

/** The recent rides to redo: past rides, most recent end first, as list rows. */
export function recentRidesParams(page: number): ListPublicationsParams {
  return {
    type: PublicationType.RIDE,
    when: PublicationWhen.PAST,
    view: ListViewMode.COMPACT,
    page,
    size: RECENT_RIDES_PAGE_SIZE,
  }
}

/**
 * The past rides made from a template, most recent first: where the screens look for the ride it was
 * last used by, whatever page of the recent rides is shown. By its id, never its name: a renamed
 * template keeps its rides, and two of the same name do not share theirs (docs/LEDGER_*.md WEB-419).
 * An empty id is no filter for the API: callers disable the query without a template.
 */
export function templateLastRideParams(templateId: string): ListPublicationsParams {
  return {
    type: PublicationType.RIDE,
    when: PublicationWhen.PAST,
    view: ListViewMode.COMPACT,
    template: templateId,
    page: 0,
    size: 20,
  }
}

/**
 * The past rides a new ride from `templateId` takes its weekday and hour from (docs/LEDGER_*.md
 * WEB-408); read only when the address names no date.
 */
export function useTemplateLastRides(teamSlug: string, templateId: string | undefined) {
  const query = useListPublications(teamSlug, templateLastRideParams(templateId ?? ''), {
    // Without `LIST_QUERY`: another template's rides, kept while its own load, would date the ride
    query: { enabled: templateId !== undefined },
    request: LIST_REQUEST,
  })
  const rides = (query.data?.publications ?? []).filter(
    (p): p is RideDto => p.type === PublicationType.RIDE
  )
  return { rides, loading: query.isLoading }
}

/**
 * Server side of a `?template=` address: the template, then its groups' routes and, without a date,
 * its past rides.
 */
async function prefetchTemplateBase(
  queryClient: QueryClient,
  teamSlug: string,
  slug: string,
  dated: boolean
) {
  await prefetchGetTemplateQuery(queryClient, teamSlug, slug)
  const template = queryClient.getQueryData<RideTemplateDto>(getGetTemplateQueryKey(teamSlug, slug))
  if (!template) return
  await Promise.all([
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideFormGroupRouteSlugs(template), {
      geometry: false,
    }),
    !dated &&
      prefetchListPublicationsQuery(queryClient, teamSlug, templateLastRideParams(template.id), {
        request: LIST_REQUEST,
      }),
  ])
}

/** The base picked and the page of the recent rides, in the address (`?base=`, `?p=`). */
function readBaseFilters(url: URL) {
  return readUrlFilters(url.searchParams, {
    schema: rideBaseFiltersSchema,
    alias: rideBaseFiltersAlias,
  })
}

/**
 * The two lists of the « Sur quelle base » screen; `enabled` is false once a base is named. A
 * template list that fails (a platform admin who is no member gets a 403) says nothing: the
 * section is just hidden.
 */
export function useRideBaseData(teamSlug: string | undefined, page: number, enabled: boolean) {
  const templates = useListTemplates(teamSlug!, BASE_TEMPLATES_PARAMS, {
    query: { enabled: enabled && !!teamSlug },
    request: LIST_REQUEST,
  })
  const recent = useListPublications(teamSlug!, recentRidesParams(page), {
    query: { ...LIST_QUERY, enabled: enabled && !!teamSlug },
    request: LIST_REQUEST,
  })
  return { templates, recent }
}

/** The ride to redo, in full, and the templates page its own template is looked up in. */
export function useRideCopySource(teamSlug: string | undefined, rideSlug: string | undefined) {
  const ride = useGetRide(teamSlug!, rideSlug!, {
    query: { enabled: !!teamSlug && !!rideSlug, retry: false },
  })
  const templates = useListTemplates(teamSlug!, BASE_TEMPLATES_PARAMS, {
    query: { enabled: !!teamSlug && !!ride.data?.templateId },
    request: LIST_REQUEST,
  })
  return { ride, templates }
}

/**
 * What of the ride to redo still exists (docs/LEDGER_*.md WEB-271): its routes through the bulk
 * read (a deleted or unreadable route is left out of the answer) and each captain through the
 * member directory (searched by display name, matched by id). A read that fails keeps what it could
 * not check: only a clear answer drops a route or a captain.
 */
export function useRideCopyKeep(teamSlug: string, ride: RideDto | undefined) {
  const routeSlugs = useMemo(() => rideFormGroupRouteSlugs(ride), [ride])
  const bulk = useRoutesBulk(
    teamSlug,
    { slug: routeSlugs, geometry: false },
    { enabled: routeSlugs.length > 0 }
  )
  const leaders = useMemo(() => {
    const byId = new Map<string, string>()
    ride?.groups.forEach((g) => g.leader && byId.set(g.leader.id, g.leader.displayName))
    return [...byId]
  }, [ride])
  const members = useQueries({
    queries: leaders.map(([, displayName]) => ({
      ...getGetMembersQueryOptions(
        teamSlug,
        { search: displayName, size: 20 },
        {
          request: LIST_REQUEST,
        }
      ),
      retry: false,
    })),
  })
  const loading = !!ride && (bulk.isLoading || members.some((q) => q.isLoading))
  const keep = useMemo<RideCopyKeep | undefined>(() => {
    if (!ride || loading) return undefined
    const live = new Set(bulk.data?.routes.map((r) => r.slug) ?? [])
    // A chunk that failed says nothing about its routes
    bulk.failedSlugs.forEach((slug) => live.add(slug))
    const leaderIds = new Set<string>()
    leaders.forEach(([id], i) => {
      const q = members[i]
      if (q.isError || !q.data || q.data.members.some((m) => m.user.id === id)) leaderIds.add(id)
    })
    return { routeSlugs: live, leaderIds }
  }, [ride, loading, bulk.data, bulk.failedSlugs, leaders, members])
  return { keep, loading, losses: ride && keep ? rideCopyLosses(ride, keep) : undefined }
}

async function prefetchRideCopySource(queryClient: QueryClient, teamSlug: string, slug: string) {
  await prefetchGetRideQuery(queryClient, teamSlug, slug)
  const ride = queryClient.getQueryData<RideDto>(getGetRideQueryKey(teamSlug, slug))
  await Promise.all([
    ride?.templateId &&
      prefetchListTemplatesQuery(queryClient, teamSlug, BASE_TEMPLATES_PARAMS, {
        request: LIST_REQUEST,
      }),
    ...rideFormPlaceIds(ride).map((placeId) =>
      prefetchGetPlaceQuery(queryClient, teamSlug, placeId)
    ),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideFormGroupRouteSlugs(ride), {
      geometry: false,
    }),
  ])
}

/**
 * The two lists of the base screen, then what it reads of the base it opens on (docs/LEDGER_*.md
 * WEB-270), chosen as `RideBaseScreen` does: the past rides of a template, for its day; a ride that
 * is not on the page of the list; nothing for a blank one.
 */
async function prefetchBaseScreen(queryClient: QueryClient, teamSlug: string, url: URL) {
  const { base, page } = readBaseFilters(url)
  const recentParams = recentRidesParams(page)
  await Promise.all([
    prefetchListTemplatesQuery(queryClient, teamSlug, BASE_TEMPLATES_PARAMS, {
      request: LIST_REQUEST,
    }),
    prefetchListPublicationsQuery(queryClient, teamSlug, recentParams, { request: LIST_REQUEST }),
  ])
  if (base === BLANK_BASE) return
  const recentRides = (
    queryClient.getQueryData<PublicationListResponse>(
      getListPublicationsQueryKey(teamSlug, recentParams)
    )?.publications ?? []
  ).filter((p): p is RideDto => p.type === PublicationType.RIDE)
  const rideSlug = slugOfBase('ride', base)
  if (rideSlug) {
    if (recentRides.some((ride) => ride.slug === rideSlug)) return
    await prefetchGetRideQuery(queryClient, teamSlug, rideSlug)
    if (queryClient.getQueryData(getGetRideQueryKey(teamSlug, rideSlug))) return
  }
  const templates =
    queryClient.getQueryData<RideTemplateListResponse>(
      getListTemplatesQueryKey(teamSlug, BASE_TEMPLATES_PARAMS)
    )?.templates ?? []
  const template =
    templates.find((x) => x.slug === slugOfBase('template', base)) ??
    defaultTemplate(templates, recentRides)
  if (!template) return
  await prefetchListPublicationsQuery(queryClient, teamSlug, templateLastRideParams(template.id), {
    request: LIST_REQUEST,
  })
}

/**
 * Server-side counterpart of {@link useCreateRideFormData}'s ride-form-specific data (the team
 * itself comes from the `teamScopedPrefetch` wrapper). Covers more than the hook: the two
 * `PlaceSelect` fields and the `TagPicker` are queried by the sheet's fields, and what the
 * address names is read by the page: nothing to open, what the base screen reads; `?template`,
 * that template; `?from`, that ride and what its copy shows.
 */
export async function prefetchCreateRideForm(queryClient: QueryClient, teamSlug: string, url: URL) {
  const base = readCreateRideBase(null, url.searchParams)
  await Promise.all([
    prefetchRideFormPlaces(queryClient, teamSlug),
    prefetchTeamTags(queryClient, teamSlug, 'RIDE'),
    base === null && prefetchBaseScreen(queryClient, teamSlug, url),
    base?.kind === 'template' &&
      prefetchTemplateBase(queryClient, teamSlug, base.slug, !!readDateParam(url.searchParams)),
    base?.kind === 'ride' && prefetchRideCopySource(queryClient, teamSlug, base.slug),
  ])
}

/**
 * Every query `EditRidePage` itself owns, returned as the raw query results so the page keeps
 * reading `.data` / `.isLoading` directly.
 */
export function useEditRideFormData(teamSlug?: string, rideSlug?: string) {
  const team = useGetTeam(teamSlug!, { query: { enabled: !!teamSlug } })
  const ride = useGetRide(teamSlug!, rideSlug!, {
    query: { enabled: !!teamSlug && !!rideSlug },
  })
  return { team, ride }
}

/**
 * Server-side counterpart of {@link useEditRideFormData}'s ride-form-specific data (the team itself
 * comes from the `teamScopedPrefetch` wrapper). Covers more than the hook the same way
 * {@link prefetchCreateRideForm} does: everything the sheet reads on its first
 * paint in the browser (the server shows a loader, the cache is warm when it mounts), on top of the ride itself which `EditRidePage` does own.
 *
 * Two phases, because the second depends on the first: the form's current selections — the two
 * chosen places, the ride's own route, and each group's route — are only knowable once the ride is
 * in cache. These are not lists waiting for a click but values the form renders straight away: the
 * places and group routes were the gaps reported on `rideEdit` once the pickers were gated, and the
 * ride's own route the one `e2e/routes-render.e2e.ts` reported once its dataset gave the ride one.
 */
export async function prefetchEditRideForm(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string
) {
  await Promise.all([
    prefetchGetRideQuery(queryClient, teamSlug, rideSlug),
    prefetchRideFormPlaces(queryClient, teamSlug),
    prefetchTeamTags(queryClient, teamSlug, 'RIDE'),
  ])

  const ride = queryClient.getQueryData<RideDto>(getGetRideQueryKey(teamSlug, rideSlug))
  await Promise.all([
    ...rideFormPlaceIds(ride).map((placeId) =>
      prefetchGetPlaceQuery(queryClient, teamSlug, placeId)
    ),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideFormGroupRouteSlugs(ride), {
      geometry: false,
    }),
  ])
}

/**
 * The `RideRequest` that rewrites `ride` as it stands. `RideDto` carries resolved objects where the
 * request wants references — `leader` vs `leaderId` on each group, `startPlace`/`endPlace` vs
 * `…PlaceId` — and the server applies every field of a PUT, absent ones included. Sending the DTO
 * spread as-is therefore wipes each group's leader and both places: the edit form did it until it
 * mapped them, and the publish/unpublish/cancel menu of the detail page did it after.
 *
 * Dates go back as wall times of the ride's own zone (`RideDto.timezone`), the form the request
 * takes (docs/LEDGER_*.md API-60): an instant with an offset is only tolerated during the transition.
 * A group's `time` already is a wall time of that zone.
 */
export function rideToRequest(ride: RideDto): RideRequest {
  return {
    name: ride.name,
    media: ride.media,
    dateTime: instantToWallTime(ride.dateTime, ride.timezone),
    status: ride.status,
    visibility: ride.visibility,
    startPlaceId: ride.startPlace?.id,
    endPlaceId: ride.endPlace?.id,
    publishAt: optionalWallTime(ride.publishAt, ride.timezone),
    groups: ride.groups.map((group) => ({
      id: group.id,
      name: group.name,
      time: group.time,
      averageSpeed: group.averageSpeed,
      maxParticipants: group.maxParticipants,
      routeSlug: group.routeSlug,
      leaderId: group.leader?.id,
      // An absent field clears the practice server-side: the status menu goes through here too.
      practice: group.practice,
    })),
    tagIds: ride.tags.map((tag) => tag.id),
  }
}

/**
 * The `RideRequest` of the detail page's publish/unpublish/cancel menu: `ride` as it stands with only
 * its status changed — and no `tagIds`, which the API reads as « unchanged ». Copying the cached
 * tags instead would send back a tag deleted since the page was loaded, and the API refuses an
 * unknown tag (`TAG_INVALID`) where it only meant to change the status.
 */
export function rideStatusRequest(ride: RideDto, status: Status): RideRequest {
  return { ...rideToRequest(ride), status, tagIds: undefined }
}

/**
 * Where a new ride's form leaves to: the team, when it switched the module off or for anyone but its
 * organizers. One rule for the route's
 * loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function createRideLeavesTo(
  team: TeamDetailDto,
  isPlatformAdmin: boolean
): string | undefined {
  const open =
    team.enableRides && team.enableRoutes && teamAccess(team, isPlatformAdmin).isOrganizer
  return open ? undefined : paths.team(team.slug)
}

/**
 * Where a ride's edit form leaves to: the team, when it switched the module off; the ride, for whom
 * the backend's answer (docs/LEDGER_*.md WEB-166, decision D7) says may not edit it. One rule for the
 * route's loader and the page's own `<Navigate>` (docs/LEDGER_*.md WEB-378).
 */
export function editRideLeavesTo(team: TeamDetailDto, ride: RideDto): string | undefined {
  if (!(team.enableRides && team.enableRoutes)) return paths.team(team.slug)
  return ride.permissions.canEdit ? undefined : paths.ride(team.slug, ride.slug)
}

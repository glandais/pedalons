import { LIST_REQUEST } from '@/lib/listQuery'
import type { QueryClient } from '@tanstack/react-query'
import { prefetchEntityTeam } from '@/lib/entityTeam'
import {
  prefetchGetRideQuery,
  getGetRideQueryKey,
  prefetchGetRideWeatherQuery,
  prefetchGetRideParticipantsQuery,
} from '@/api/endpoints/rides/rides'
import { prefetchGetAvailableServicesQuery } from '@/api/endpoints/gps-services/gps-services'
import { prefetchRoutesBulkChunked } from '@/config/prefetchHelpers'
import { readUrlFilters } from '@/hooks/useUrlFilters'
import {
  groupParticipantFiltersAlias,
  groupParticipantFiltersSchema,
  groupParticipantsParams,
} from '@/hooks/filters/groupParticipantFilters'
import { useAuthStore } from '@/store/authStore'
import type { RideDto, RideGroupDto, WeatherLegDto } from '@/api/dto'
import { Status } from '@/api/dto'
import type { RouteParams } from '@/config/routes.types'
import { paths } from '@/config/paths'
import { hasWindForecast } from '@/lib/weatherOnRoute'
import { isOver } from '@/utils/publicationEnd'
import {
  leavesGroupPage,
  prefetchRideMap,
  rideRouteSlugs,
  soloGroup,
  useRideDetailData,
  WEATHER_REQUEST,
} from './rideDetailData'

/**
 * The one description of what a ride group's page reads (`RideGroupPage`, route `ride-group`),
 * same contract as `rideDetailData.ts`, whose reads it *is*: the ride, its weather and the ride's
 * routes bulk, under the ride page's own query keys, so going from the ride to one of its groups
 * and back reads nothing twice. Only the group's participants are its own, their search and page
 * in the query string (`groupParticipantFilters.ts`).
 *
 * It also serves the group's fullscreen map (`RideGroupFullscreenMapPage`, route `ride-group-map`,
 * ledger WEB-117): same hook, and a prefetch of the same keys minus what only the page's children
 * read (participants, GPS services) — the solo ride's map's (`prefetchRideMap`) — one module, two
 * routes (docs/SSR-data-loading.md).
 */

/**
 * The group's page data: the ride page's reads, plus the group itself and its leg of the forecast
 * — both looked up by id, undefined for a group the ride no longer has (an old link after an edit).
 */
export function useRideGroupData(teamSlug?: string, rideSlug?: string, groupId?: string) {
  const data = useRideDetailData(teamSlug, rideSlug)
  const group = data.ride.data?.groups?.find((g) => g.id === groupId)
  const leg = data.weather.data?.legs.find((l) => !!groupId && l.groupId === groupId)
  return { ...data, group, leg }
}

/**
 * Server-side counterpart of {@link useRideGroupData}, in two phases like the ride's: the routes
 * bulk needs the ride's groups, the team and the participants the ride's computed rights.
 * No comments: they stay on the ride's page.
 */
export async function prefetchRideGroup(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string,
  groupId: string,
  url: URL
): Promise<void> {
  const filters = readUrlFilters(url.searchParams, {
    schema: groupParticipantFiltersSchema,
    alias: groupParticipantFiltersAlias,
  })
  await Promise.all([
    prefetchGetRideQuery(queryClient, teamSlug, rideSlug),
    prefetchGetRideWeatherQuery(queryClient, teamSlug, rideSlug, { request: WEATHER_REQUEST }),
  ])

  const ride = queryClient.getQueryData<RideDto>(getGetRideQueryKey(teamSlug, rideSlug))
  await Promise.all([
    // Only when the ride says the team answers the reader (docs/LEDGER_*.md WEB-166).
    prefetchEntityTeam(queryClient, teamSlug, ride?.team),
    prefetchRoutesBulkChunked(queryClient, teamSlug, rideRouteSlugs(ride)),
    ride?.permissions.canSeeParticipants
      ? prefetchGetRideParticipantsQuery(
          queryClient,
          teamSlug,
          rideSlug,
          groupParticipantsParams(groupId, filters),
          { request: LIST_REQUEST }
        )
      : Promise.resolve(queryClient),
    useAuthStore.getState().isAuthenticated
      ? prefetchGetAvailableServicesQuery(queryClient)
      : Promise.resolve(queryClient),
  ])
}

/**
 * Server-side counterpart of {@link useRideGroupData} for the group's fullscreen map: the ride
 * page's reads under their own keys, exactly those of the solo ride's map (`prefetchRideMap`) — a
 * group's map reads nothing of its own.
 */
export function prefetchRideGroupMap(
  queryClient: QueryClient,
  teamSlug: string,
  rideSlug: string
): Promise<void> {
  return prefetchRideMap(queryClient, teamSlug, rideSlug)
}

/**
 * The group's leg when its map offers the Météo mode (WEB-115): a forecast with at least one
 * point's weather, on a ride not cancelled. Until when is the server's call: past the day the ride ends its leg has no forecast (OUT_OF_RANGE, API-170 and API-183). One rule for the group's page and its
 * fullscreen map, which must agree: a link to the map in the Météo mode falls back on the grade
 * exactly when the page would.
 */
export function groupWindLeg(
  ride: RideDto,
  leg: WeatherLegDto | undefined
): WeatherLegDto | undefined {
  return ride.status !== Status.CANCELLED && hasWindForecast(leg) ? leg : undefined
}

/**
 * The `ride-group` route's `dataRedirect` (ledger WEB-79): a ride with at most one group has no
 * group page — a solo ride's own page is its group's, and a group link to a ride without groups can
 * only be stale —, so the group's URL is replaced by the ride's, query string kept (`?q=`/`?p=` are
 * the same participants filters there). Reads only the ride `prefetchRideGroup` cached; without it
 * (a private team rendered anonymously), `undefined`, and `RideGroupPage` leaves on the client.
 */
export function rideGroupDataRedirect(
  queryClient: QueryClient,
  params: RouteParams,
  url: URL
): string | undefined {
  if (!params.teamSlug || !params.rideSlug) return undefined
  const ride = queryClient.getQueryData<RideDto>(
    getGetRideQueryKey(params.teamSlug, params.rideSlug)
  )
  if (!ride || !leavesGroupPage(ride)) return undefined
  return paths.ride(params.teamSlug, ride.slug) + url.search
}

/**
 * Where a group's map leaves to when its ride has no group page (WEB-79), `undefined` when it has
 * one: a solo ride's map is now its own (`ride-map`, WEB-118) — the same map, the same group, and the
 * mode the link asked for (`?color=`, kept) —, so a group map link shared before the group became
 * the only one still opens a map rather than the ride's page; a ride without groups has no group to
 * draw, so its page. One rule for the route's loader and the page's own `<Navigate>`.
 */
export function rideGroupMapLeavesTo(
  ride: RideDto,
  teamSlug: string,
  search: string
): string | undefined {
  if (!leavesGroupPage(ride)) return undefined
  return soloGroup(ride)
    ? paths.rideMap(teamSlug, ride.slug) + search
    : paths.ride(teamSlug, ride.slug)
}

/**
 * The `ride-group-map` route's `dataRedirect`: {@link rideGroupMapLeavesTo}, from the ride
 * `prefetchRideGroupMap` cached; without it, `undefined`, and the page leaves on the client.
 */
export function rideGroupMapDataRedirect(
  queryClient: QueryClient,
  params: RouteParams,
  url: URL
): string | undefined {
  if (!params.teamSlug || !params.rideSlug) return undefined
  const ride = queryClient.getQueryData<RideDto>(
    getGetRideQueryKey(params.teamSlug, params.rideSlug)
  )
  return ride ? rideGroupMapLeavesTo(ride, params.teamSlug, url.search) : undefined
}

/**
 * What a rider can do on this group, from what the server enforces at join (`RideService.joinGroup`):
 * one group per ride, a second join is refused (409 `ALREADY_REGISTERED`) — moving goes through the
 * `switch` endpoint, offered on the ride's group cards ({@link canSwitchTo}) — so a reader registered
 * in another group is told so, never offered « Rejoindre ».
 *
 * The app's rules (docs/LEDGER_*.md WEB-167, R6; `rideGroupAction` in the app): « Quitter le groupe »
 * stays until the ride is over (`isOver`, its `endDateTime`), never on a cancelled ride, where the
 * « J'y vais » badge alone stays (KIT §8 and §9, ledger WEB-165). A full group says « Complet » to
 * whoever may register, even to a reader registered in another group. Nothing at all once the ride is
 * over or cancelled.
 */
export type GroupAction = 'join' | 'leave' | 'registeredElsewhere' | 'full' | 'none'

export function groupAction(
  ride: RideDto,
  group: RideGroupDto,
  now: number = Date.now()
): GroupAction {
  if (ride.status === Status.CANCELLED || isOver(ride, now)) return 'none'
  if (group.registered) return 'leave'
  // The backend's answer (docs/LEDGER_*.md WEB-166): a member, the ride published, not every group
  // gone — exact on a detail, which is where this is called. True for a registered reader too.
  const canRegister = !!ride.permissions.canRegister
  if (group.full) return canRegister ? 'full' : 'none'
  if (ride.registeredGroupId && ride.registeredGroupId !== group.id) return 'registeredElsewhere'
  return canRegister && !ride.registered ? 'join' : 'none'
}

/**
 * Whether the ride's team works with routes: said by the ride itself (`team.enableRoutes`), which a
 * reader by link of a private team's public ride gets too — the team's own record is read only by
 * its accessible readers (docs/LEDGER_*.md WEB-276). The record fetched is the fallback of a cache
 * written before the field existed.
 */
export function teamUsesRoutes(
  ride: { team: { enableRoutes?: boolean } },
  fetched: boolean | undefined
): boolean | undefined {
  return ride.team.enableRoutes ?? fetched
}

/**
 * « Parcours à venir » (docs/LEDGER_*.md WEB-253): a published ride that is still to come, in a team
 * that works with routes, and a group that has none yet — the organiser has not given it one.
 * Computed by every client from what it reads; a draft, a cancelled or a finished ride says nothing.
 */
export function routeToCome(
  ride: Pick<RideDto, 'status' | 'endDateTime'>,
  group: Pick<RideGroupDto, 'routeSlug'>,
  teamUsesRoutes: boolean | undefined,
  now: number = Date.now()
): boolean {
  return (
    !!teamUsesRoutes && ride.status === Status.PUBLISHED && !isOver(ride, now) && !group.routeSlug
  )
}

/**
 * Whether the group's own page offers « Quitter le groupe »: to a reader in it, after the end too —
 * to correct who came —, never on a cancelled ride (decision of 2026-11-12, KIT §9; the app's group
 * page does the same). The cards stop at the end ({@link groupAction}).
 */
export function canLeaveFromGroupPage(ride: RideDto, group: RideGroupDto): boolean {
  return !!group.registered && ride.status !== Status.CANCELLED
}

/**
 * Whether a group card offers « Changer pour {groupe} » (KIT §8, ledger WEB-165): the reader is
 * registered in another group of the ride, this one is not full, the ride is not cancelled and the
 * server still takes registrations (`canRegister`, false once every group has left). One call to the
 * `switch` endpoint (ledger API-171), never a leave then a join: a group filling up between the two
 * would leave the reader in none.
 */
export function canSwitchTo(ride: RideDto, group: RideGroupDto): boolean {
  return (
    groupAction(ride, group) === 'registeredElsewhere' &&
    !group.full &&
    ride.status !== Status.CANCELLED &&
    !!ride.permissions.canRegister
  )
}

/** The ride's groups, the one the member is registered in first; the others keep their order. */
export function groupsRegisteredFirst(
  groups: RideGroupDto[],
  registeredGroupId: string | undefined | null
): RideGroupDto[] {
  const registered = groups.find((g) => g.id === registeredGroupId)
  return registered ? [registered, ...groups.filter((g) => g !== registered)] : groups
}

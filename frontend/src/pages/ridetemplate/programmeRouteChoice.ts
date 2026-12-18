import type { TFunction } from 'i18next'
import {
  Practice,
  RouteGeneratorType,
  Status,
  type GeneratedRouteDto,
  type RideDto,
  type RideRequest,
  type RouteRequest,
  type TeamDetailDto,
} from '@/api/dto'
import { sheetRouteName, sheetRouteVisibility } from '@/components/ride/sheet/sheetRoutes'
import { defaultMedia } from '@/lib/apiUtils'
import { decode2 } from '@/lib/polyline'
import { practiceSurfaceType } from '@/lib/practice'
import { rideToRequest } from '@/pages/ride/rideFormData'

/**
 * A route chosen from the programme's table (docs/LEDGER_*.md WEB-254, plan
 * docs/plans/2026-12-15-programme-de-sorties.md §7): when it may be, and the save it makes. Pure.
 */

/**
 * Why the group cannot take a route from the table: the ride is no longer a draft (a route arriving
 * on a published ride notifies its riders, which the programme never does), it may not be edited, or
 * the group is gone or has had a route meanwhile. Each of them is the ride's sheet's business.
 */
export type ProgrammeChoiceRefusal = 'notDraft' | 'notEditable' | 'groupGone' | 'hasRoute'

export function programmeChoiceRefusal(
  ride: Pick<RideDto, 'status' | 'permissions' | 'groups'>,
  groupId: string
): ProgrammeChoiceRefusal | undefined {
  if (ride.status !== Status.DRAFT) return 'notDraft'
  if (!ride.permissions.canEdit) return 'notEditable'
  const group = ride.groups.find((g) => g.id === groupId)
  if (!group) return 'groupGone'
  return group.routeSlug ? 'hasRoute' : undefined
}

/**
 * The save that gives `routeSlug` to one group, found by its id, and leaves the rest of the ride as
 * it was read: the PUT applies every field, absent ones included, hence `rideToRequest`. `tagIds` is
 * left out (« unchanged », as in `rideStatusRequest`), and `expectedVersion` makes a stale save fail
 * instead of overwriting. Undefined when the group cannot take a route: there is nothing to send.
 * `created`: the route was made for this ride (a proposal of the night put into the programme), and
 * the server marks it so (`createdRouteSlugs`, ledger `API-246`), as the ride's sheet does.
 */
export function programmeRouteRequest(
  ride: RideDto,
  groupId: string,
  routeSlug: string,
  created = false
): RideRequest | undefined {
  if (programmeChoiceRefusal(ride, groupId)) return undefined
  const request = rideToRequest(ride)
  return {
    ...request,
    groups: request.groups.map((group) => (group.id === groupId ? { ...group, routeSlug } : group)),
    tagIds: undefined,
    expectedVersion: ride.version,
    ...(created ? { createdRouteSlugs: [routeSlug] } : {}),
  }
}

/**
 * The generator's type the proposals « à étudier » are read for, from the practices the panel
 * filters on (preset to the group's): none chosen is road, the server's default; with several, road
 * then gravel. Undefined when only MTB is chosen: the night's catalog prepares no MTB loop, and a
 * section that could only be empty is not shown (plan §8, F8).
 */
export function proposalType(practices: readonly Practice[]): RouteGeneratorType | undefined {
  if (practices.length === 0 || practices.includes(Practice.ROAD)) return RouteGeneratorType.ROAD
  if (practices.includes(Practice.GRAVEL)) return RouteGeneratorType.GRAVEL
  return undefined
}

/** The generator's bounds and default distance, in km (`GET …/route-generator/catalog`). */
const CATALOG_MIN_KM = 10
const CATALOG_MAX_KM = 200
const CATALOG_DEFAULT_KM = 50

/**
 * The distance the proposals are asked at, in km: the panel's wanted distance, within the
 * generator's bounds, else (« Toutes ») the server's default. The server serves the nearest band.
 */
export function proposalDistanceKm(targetM: number | undefined): number {
  if (targetM === undefined) return CATALOG_DEFAULT_KM
  return Math.min(CATALOG_MAX_KM, Math.max(CATALOG_MIN_KM, Math.round(targetM / 1000)))
}

/**
 * The route a proposal of the night becomes once put into the programme (plan §8, F11 and F12): the
 * loop's points (counted in the planner quota, like any route the sheet makes from a proposal),
 * named and made visible by the sheet's own rules — « {sortie} – {groupe} », the ride's visibility
 * and never `PUBLIC` — its surface the group's practice, else the loop's type.
 */
export function proposalRouteRequest(i: {
  ride: Pick<RideDto, 'name' | 'visibility' | 'groups'>
  groupId: string
  team: Pick<TeamDetailDto, 'allowedContentVisibilities' | 'defaultContentVisibility'>
  route: Pick<GeneratedRouteDto, 'polyline'>
  type: RouteGeneratorType
  dateLabel: string
  language: string
  t: TFunction
}): RouteRequest {
  const group = i.ride.groups.find((g) => g.id === i.groupId)
  // The generator's types are the practices' names: ROAD, GRAVEL, MTB
  const practice = group?.practice ?? (i.type as Practice)
  return {
    name: sheetRouteName({
      rideName: i.ride.name,
      groupNames: group ? [group.name] : [],
      dateLabel: i.dateLabel,
      language: i.language,
      t: i.t,
    }),
    media: defaultMedia(),
    surfaceType: practiceSurfaceType(practice),
    visibility: sheetRouteVisibility(
      i.ride.visibility,
      i.team.allowedContentVisibilities.route,
      i.team.defaultContentVisibility
    ),
    excludedFromGenerator: false,
    points: decode2(i.route.polyline).map(([lng, lat]) => ({ lat, lng })),
  }
}

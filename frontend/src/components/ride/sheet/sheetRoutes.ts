import type { TFunction } from 'i18next'
import {
  ListViewMode,
  NearType,
  RouteRetouchOperation,
  RouteSortBy,
  SortDirection,
  Visibility,
  type GeoPoint,
  type GroupRequest,
  type ListRoutesParams,
  type PlannerQuotaDto,
  type Practice,
  type RetouchedRouteDto,
  type RouteRetouchOfferDto,
  type RouteRetouchResponse,
  type RouteUsageDto,
  type SurfaceType,
  type UnitSystem,
  type WindDirection,
} from '@/api/dto'
import { getUnitConfig } from '@/utils/unitFormat'
import {
  createRouteBodyRouteNameMax,
  createRouteBodyRouteNameMin,
} from '@/api/zod/routes/routes.zod'
import { practiceSurfaces } from '@/lib/practice'
import type { RouteHost } from '../../route/choice/routeHost'
import type { RouteMenuSource, RouteTarget } from '../form/rideFormTypes'
import { deriveSources } from '../form/rideRouteSources'

/**
 * The pure rules of the sheet's route gestures (docs/LEDGER_*.md WEB-250): the name and visibility
 * of a route created from the sheet, the distances of a shorter variant, the wind verdict, the
 * list requests of the choice panel, the quota cost of a gesture, what a removal frees.
 */

const MILE_M = 1609.344

/**
 * The routes proposed start within this distance of the ride's, or the stage's, start: on the place
 * itself (docs/LEDGER_*.md WEB-242).
 */
const NEAR_START_RADIUS_M = 300

/** « {sortie} – {groupes} »: the ride's title (its date when it has none) and the groups the route is for. */
export function sheetRouteName(i: {
  rideName: string
  groupNames: string[]
  dateLabel: string
  language: string
  t: TFunction
  /** The same for a trip's stage: « {voyage} – {étape} » (docs/LEDGER_*.md WEB-362). */
  host?: RouteHost
}): string {
  const base =
    i.rideName.trim() ||
    i.t(i.host === 'stage' ? 'trips.sheet.route.untitled' : 'rides.sheet.routeName.untitled', {
      date: i.dateLabel,
    })
  const groups = new Intl.ListFormat(i.language, { type: 'conjunction' }).format(i.groupNames)
  const name = `${base} – ${groups}`.slice(0, createRouteBodyRouteNameMax).trim()
  return name.length >= createRouteBodyRouteNameMin
    ? name
    : base.padEnd(createRouteBodyRouteNameMin)
}

/**
 * The visibility of a route created for a ride: the ride's own when it is private, public by link
 * for a public ride — never `PUBLIC`, which is a decision — within what the team allows for routes.
 * The same target as the alignment of `useVisibilityAlignment`, so saving the ride asks nothing.
 */
export function sheetRouteVisibility(
  ride: Visibility,
  allowed: readonly Visibility[],
  fallback: Visibility
): Visibility {
  const wanted = ride === Visibility.TEAM ? Visibility.TEAM : Visibility.PUBLIC_UNLISTED
  if (allowed.length === 0 || allowed.includes(wanted)) return wanted
  return allowed.includes(fallback) ? fallback : allowed[0]
}

type GroupPractice = GroupRequest['practice']

/** The practice every group of the target shares: none when they differ. */
export function targetPractice(
  groups: ReadonlyArray<Pick<GroupRequest, 'practice'>>,
  target: RouteTarget
): GroupPractice {
  if (target.indices.length === 0) return undefined
  const first = groups[target.indices[0]]?.practice
  return target.indices.every((i) => groups[i]?.practice === first) ? first : undefined
}

/**
 * The distances a shorter variant of the route is proposed at: multiples of a round step in the
 * unit shown (10 above 40, 5 below), between the engine's smallest distance and a little under the
 * route's own length. The smallest and the largest are kept, at most two, rising, in km.
 */
export function variantDistancesKm(offer: RouteRetouchOfferDto, unit: UnitSystem): number[] {
  if (!offer.available || !offer.operations.includes(RouteRetouchOperation.RESIZE)) return []
  if (offer.originalDistanceM === undefined || offer.minDistanceKm === undefined) return []
  const perUnitKm = getUnitConfig(unit).distanceUnit === 'mi' ? MILE_M / 1000 : 1
  const current = offer.originalDistanceM / 1000 / perUnitKm
  const min = offer.minDistanceKm / perUnitKm
  const minChange = (offer.minChangeKm ?? 1) / perUnitKm
  const step = current > 40 ? 10 : 5
  const upper = current - Math.max(minChange, step / 2)
  const values: number[] = []
  for (let v = Math.ceil(min / step - 1e-9) * step; v <= upper + 1e-9; v += step) values.push(v)
  const kept = values.length > 2 ? [values[0], values[values.length - 1]] : values
  return kept.map((v) => Math.round(v * perUnitKm * 10) / 10)
}

import type { RouteWindVerdict as WindVerdict } from '@/lib/badgeColors.generated'
export type { WindVerdict }

const SECTORS: readonly WindDirection[] = [
  'NORTH',
  'NORTH_EAST',
  'EAST',
  'SOUTH_EAST',
  'SOUTH',
  'SOUTH_WEST',
  'WEST',
  'NORTH_WEST',
]

/**
 * How the route's wind sector sits against the day's: 0 or 1 sector apart suits, 2 is a crosswind,
 * 3 or 4 is poor. Both are the sector the wind blows from (`RouteDto.windDirection`, the weather's
 * compass): the route's is where it heads away from its start, so the same sector means headwind
 * out and tailwind home, the opposite one headwind home (docs/LEDGER_*.md API-246).
 */
export function windVerdict(route?: WindDirection, day?: WindDirection): WindVerdict | undefined {
  if (!route || !day) return undefined
  const i = SECTORS.indexOf(route)
  const j = SECTORS.indexOf(day)
  if (i < 0 || j < 0) return undefined
  const gap = Math.abs(i - j)
  const d = Math.min(gap, SECTORS.length - gap)
  return d <= 1 ? 'suited' : d === 2 ? 'cross' : 'unsuited'
}

export type LastRidden =
  | { kind: 'never' }
  | { kind: 'future'; date: string }
  | { kind: 'thisWeek' }
  | { kind: 'weeks'; weeks: number }
  | { kind: 'overYear' }

const DAY_MS = 86_400_000

/** When a route was last ridden; « never » only for those who may sort by it (the others never get the field). */
export function lastRidden(
  lastUsedAt: string | undefined,
  now: number,
  canSortByLastUsed: boolean
): LastRidden | undefined {
  if (!lastUsedAt) return canSortByLastUsed ? { kind: 'never' } : undefined
  const at = new Date(lastUsedAt).getTime()
  if (Number.isNaN(at)) return undefined
  if (at > now) return { kind: 'future', date: lastUsedAt }
  const days = (now - at) / DAY_MS
  if (days > 365) return { kind: 'overYear' }
  const weeks = Math.floor(days / 7)
  return weeks < 1 ? { kind: 'thisWeek' } : { kind: 'weeks', weeks }
}

/** The routes near the distance wanted: 15 % either side, at least 5 km. */
export function distanceWindowM(targetM: number): { minDistance: number; maxDistance: number } {
  const margin = Math.max(targetM * 0.15, 5000)
  return {
    minDistance: Math.max(0, Math.round(targetM - margin)),
    maxDistance: Math.round(targetM + margin),
  }
}

export const SHEET_LIST_SIZE = 10

/** « Réutiliser »: the least recently ridden first (never ridden last); « Plus récents »: the latest modified first. */
export type SheetSort = 'reuse' | 'recent'

/**
 * The one list of the choice panel (docs/LEDGER_*.md WEB-261): the team's routes starting near the
 * ride's start (the whole library while it has none), by distance window, practice surfaces (the
 * union of the practices chosen), wind sector and name, one page at a time. « Réutiliser » is only
 * for those who may sort by last use: for the others it falls back to « Plus récents ».
 * `exceptRideSlug`, the ride being filled in once its draft exists, is left out of the last use
 * and of « Réutiliser »: its own date is not a previous ride (docs/LEDGER_*.md WEB-260).
 */
export function sheetRoutesParams(c: {
  start?: GeoPoint
  practices?: readonly Practice[]
  targetM?: number
  wind?: WindDirection
  sort: SheetSort
  canSortByLastUsed: boolean
  search?: string
  exceptRideSlug?: string
  page: number
}): ListRoutesParams {
  const params: ListRoutesParams = {
    page: c.page,
    size: SHEET_LIST_SIZE,
    excludeDeleted: true,
    view: ListViewMode.COMPACT,
  }
  if (c.start) {
    params.nearLat = c.start.lat
    params.nearLon = c.start.lng
    params.nearRadius = NEAR_START_RADIUS_M
    params.nearType = NearType.START
  }
  if (c.practices && c.practices.length > 0) {
    params.surfaceType = [...new Set(c.practices.flatMap((p) => practiceSurfaces(p)))]
  }
  if (c.targetM !== undefined) Object.assign(params, distanceWindowM(c.targetM))
  if (c.wind) params.windDirection = c.wind
  const search = c.search?.trim()
  if (search) params.search = search
  if (c.exceptRideSlug) params.lastUsedExceptRide = c.exceptRideSlug
  if (c.sort === 'reuse' && c.canSortByLastUsed) {
    params.sortBy = RouteSortBy.LAST_USED
    params.sortDir = SortDirection.ASC
  } else {
    params.sortBy = RouteSortBy.DATE_TIME
    params.sortDir = SortDirection.DESC
  }
  return params
}

export type SaveCost =
  { kind: 'free' } | { kind: 'counted'; limit: number; remaining: number } | { kind: 'spent' }

/** What a save of a drawn or generated track costs the team's monthly quota. */
export function plannerSaveCost(
  quota: PlannerQuotaDto | null | undefined,
  isPlatformAdmin: boolean
): SaveCost {
  if (isPlatformAdmin || !quota || quota.limit == null) return { kind: 'free' }
  const remaining = quota.limit - quota.used
  return remaining <= 0 ? { kind: 'spent' } : { kind: 'counted', limit: quota.limit, remaining }
}

/** The routes the groups had and no longer have. */
export function releasedSlugs(
  before: readonly (string | undefined)[],
  after: readonly (string | undefined)[]
): string[] {
  const kept = new Set(after)
  return [...new Set(before)].filter((s): s is string => !!s && !kept.has(s))
}

/** The usages of a route other than the ride, or the trip, being edited. */
export function otherUsages(
  usages: RouteUsageDto[],
  currentSlug?: string,
  host: RouteHost = 'ride'
): RouteUsageDto[] {
  const type = host === 'stage' ? 'TRIP' : 'RIDE'
  return usages.filter(
    (u) => !(currentSlug !== undefined && u.type === type && u.slug === currentSlug)
  )
}

/** The metres a variant shares with the route it comes from, exactly as the engine kept them. */
export function variantSharedM(answer: RouteRetouchResponse, candidate: RetouchedRouteDto): number {
  return candidate.keptShare * answer.originalDistanceM
}

/** The routes of the ride a shorter variant can start from: those of the target's practice when it has one. */
export function variantSources(
  groups: ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>,
  target: RouteTarget,
  routesBySlug: ReadonlyMap<string, { distance?: number; surfaceType?: SurfaceType }>,
  label: (index: number) => string,
  practice?: Practice
): RouteMenuSource[] {
  const sources = deriveSources(groups, target, routesBySlug, label)
  if (!practice) return sources
  const surfaces = practiceSurfaces(practice)
  return sources.filter((s) => {
    const surface = routesBySlug.get(s.routeSlug)?.surfaceType
    return surface !== undefined && surfaces.includes(surface)
  })
}

/**
 * The groups « Faire une variante » on a block's route may aim at (docs/LEDGER_*.md WEB-260): the
 * block's own groups, then the groups without a route, in the form's order. Never a group of
 * another block — its route changes through its own « Changer ».
 */
export function blockVariantTargets(
  groups: ReadonlyArray<Pick<GroupRequest, 'routeSlug'>>,
  block: { indices: readonly number[] }
): number[] {
  const without = groups.flatMap((group, index) =>
    !group.routeSlug && !block.indices.includes(index) ? [index] : []
  )
  return [...block.indices, ...without]
}

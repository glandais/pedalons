import {
  ListViewMode,
  PublicationType,
  PublicationWhen,
  type GeoPoint,
  type ListPublicationsParams,
  type PlaceDetailDto,
  type RideDto,
} from '@/api/dto'
import { geoPointOf, metersBetween, ROUTE_GAP_THRESHOLD_M } from '@/lib/rideRouteGap'
import type { Lineage } from './useSheetRouteCreation'

/**
 * The pure rules of the sheet's finish (docs/LEDGER_*.md WEB-251): the team's latest finishes, what a
 * route's end says against the ride's finish, and what a realignment does to a variant's filiation.
 * Nothing here asks the engine: the verdict is read off the route's own end.
 */

/** The past rides, the most recent end first: enough of them to find three distinct finishes. */
export function recentFinishesParams(): ListPublicationsParams {
  return {
    type: PublicationType.RIDE,
    when: PublicationWhen.PAST,
    view: ListViewMode.COMPACT,
    page: 0,
    size: 20,
  }
}

/** The rides among a page of publications. */
export function ridesOf(publications: ReadonlyArray<{ type: string }> | undefined): RideDto[] {
  return (publications ?? []).filter((p): p is RideDto => p.type === PublicationType.RIDE)
}

/**
 * The latest finishes of the team: distinct places, in the order of the rides, without the loops
 * (a ride that ends where it started) and without the ride's own start.
 */
export function recentFinishes(
  rides: ReadonlyArray<Pick<RideDto, 'startPlace' | 'endPlace'>>,
  ride: { startPlaceId?: string },
  max = 3
): PlaceDetailDto[] {
  const seen = new Set<string>()
  const finishes: PlaceDetailDto[] = []
  for (const { startPlace, endPlace } of rides) {
    if (finishes.length >= max) break
    if (!endPlace || seen.has(endPlace.id)) continue
    // A loop says nothing of the place as a finish: a later ride may still end there
    if (endPlace.id === startPlace?.id) continue
    seen.add(endPlace.id)
    if (endPlace.id === ride.startPlaceId) continue
    finishes.push(endPlace)
  }
  return finishes
}

export interface FinishContext {
  rideStart?: GeoPoint
  /** The finish place's point; none for a loop. */
  rideEnd?: GeoPoint
  /** The finish is a place being loaded: nothing can be said yet. */
  endLoading?: boolean
  /** The finish place has no position: nothing can be said. */
  unplacedEnd?: string
}

export interface FinishVerdict {
  kind: 'arrives' | 'away'
  /** The ride has no finish of its own: the route's end is compared to the start. */
  loop: boolean
  distanceM: number
  /** A known place within the threshold of the route's end, when it ends away. */
  near?: PlaceDetailDto
}

/**
 * Where a route ends against the ride's finish. Nothing (undefined) without a ride start, without a
 * known end of the route, or when the finish place cannot be placed: `routeGap` would then compare
 * to the start and say something false.
 */
export function finishVerdict(
  ride: FinishContext,
  routeEnd: GeoPoint | undefined,
  places: ReadonlyArray<PlaceDetailDto> = []
): FinishVerdict | undefined {
  if (!ride.rideStart || !routeEnd || ride.unplacedEnd || ride.endLoading) return undefined
  const loop = !ride.rideEnd
  const distanceM = metersBetween(routeEnd, ride.rideEnd ?? ride.rideStart)
  if (distanceM <= ROUTE_GAP_THRESHOLD_M) return { kind: 'arrives', loop, distanceM }
  let near: PlaceDetailDto | undefined
  let nearM = Infinity
  for (const place of places) {
    const point = geoPointOf(place.geometry)
    if (!point) continue
    const d = metersBetween(routeEnd, point)
    if (d <= ROUTE_GAP_THRESHOLD_M && d < nearM) {
      near = place
      nearM = d
    }
  }
  return { kind: 'away', loop, distanceM, near }
}

/** Metres a realigned route still shares with its parent: never more than it shared, nor than it kept. */
export function realignedLineage(old: Lineage | undefined, keptM: number): Lineage | undefined {
  return old ? { ...old, sharedM: Math.min(old.sharedM, keptM) } : undefined
}

/** The variants of `fromSlug`, now variants of its realigned copy `toSlug`. */
export function relinkChildren(
  lineages: ReadonlyMap<string, Lineage>,
  fromSlug: string,
  toSlug: string,
  toName: string,
  keptM: number
): Map<string, Lineage> {
  const next = new Map<string, Lineage>()
  for (const [slug, lineage] of lineages) {
    next.set(
      slug,
      lineage.parentSlug === fromSlug
        ? {
            parentSlug: toSlug,
            parentName: toName,
            sharedM: Math.min(lineage.sharedM, keptM),
          }
        : lineage
    )
  }
  return next
}

/** The routes « Recaler les N parcours » asks for: ending away, offered, neither asked nor kept. */
export function batchEligible(
  rows: ReadonlyArray<{ slug: string; away: boolean; offered: boolean; handled: boolean }>,
  spent: boolean
): string[] {
  if (spent) return []
  const slugs = rows.filter((r) => r.away && r.offered && !r.handled).map((r) => r.slug)
  return [...new Set(slugs)]
}

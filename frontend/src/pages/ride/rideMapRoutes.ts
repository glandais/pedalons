import type { RideDto, RideWeatherDto } from '@/api/dto'
import type { MapRouteItem } from '@/components/route/RoutesMapView'
import { routeIndexById } from '@/lib/routeColors'
import type { MapItemWind } from '@/lib/tripWeatherOnMap'
import { soloGroup } from '@/utils/soloGroup'
import { groupWindLeg } from './rideGroupData'

/**
 * The ride page's map: **one layer per distinct route**, never one per group. A ride has no route
 * of its own, only its groups do; several groups on the same route share one trace, one checkbox,
 * one colour (its index) — the bar on each of their cards.
 *
 * Built here rather than in `RoutesMapView`, which stays one layer per item for the trip page (one
 * per stage).
 */
export interface RideMapRoutes {
  /** One item per distinct route, in the groups' order. */
  items: MapRouteItem[]
  /** The item (route) each group rides; a group without any route has none. */
  itemIdByGroupId: Map<string, string>
  /** The index of each group's trace among the map's (`multiTrack`) — its route's, by group id. */
  indexByGroupId: Map<string, number>
}

/** A route's item id: its slug, so two groups on the same route land on the same item. */
export const routeItemId = (routeSlug: string) => `route-${routeSlug}`

/** A layer is named after the groups that ride its route, joined by « · ». */
export function rideMapRoutes(ride: RideDto | undefined): RideMapRoutes {
  const itemIdByGroupId = new Map<string, string>()
  const groupNamesBySlug = new Map<string, string[]>()
  for (const group of ride?.groups ?? []) {
    const slug = group.routeSlug
    if (!slug) continue
    itemIdByGroupId.set(group.id, routeItemId(slug))
    groupNamesBySlug.set(slug, [...(groupNamesBySlug.get(slug) ?? []), group.name])
  }

  // Insertion order is the order of appearance, which numbers the colours.
  const items: MapRouteItem[] = Array.from(groupNamesBySlug, ([slug, names]) => ({
    id: routeItemId(slug),
    name: names.join(' · '),
    routeSlug: slug,
  }))

  const indexByItemId = routeIndexById(items)
  const indexByGroupId = new Map<string, number>()
  for (const [groupId, itemId] of itemIdByGroupId) {
    const index = indexByItemId.get(itemId)
    if (index !== undefined) indexByGroupId.set(groupId, index)
  }

  return { items, itemIdByGroupId, indexByGroupId }
}

/**
 * The forecast of **the reader's group** — the one they are registered in, or a solo ride's only
 * group — on the route it rides, by map item id (ledger WEB-178, revised by WEB-310). One entry at
 * most; empty when the reader has no group, when the group has no route, or when its leg offers no
 * wind (`groupWindLeg`, the group page's own rule). Since the ride's one map has the layers of the
 * group chosen, it only serves the profile's tooltip on « Tous », which says that wind.
 */
export function rideMapWinds(
  ride: RideDto | undefined,
  weather: RideWeatherDto | undefined,
  itemIdByGroupId: ReadonlyMap<string, string>
): Map<string, MapItemWind> {
  const winds = new Map<string, MapItemWind>()
  if (!ride) return winds
  const groupId = soloGroup(ride)?.id ?? ride.registeredGroupId
  const itemId = groupId ? itemIdByGroupId.get(groupId) : undefined
  if (!groupId || !itemId) return winds
  const leg = groupWindLeg(
    ride,
    weather?.legs.find((l) => l.groupId === groupId)
  )
  if (leg) winds.set(itemId, { leg, timezone: ride.timezone })
  return winds
}

import type { MapRouteItem } from '@/components/route/RoutesMapView'
import { routeIndexById } from './routeColors'

/**
 * A page's traces (docs/LEDGER_*.md WEB-328, WEB-329): its map items, the item each child (a ride's
 * group, a trip's stage) rides, and each child's colour index — the one shape the ride and the trip
 * pages hand to their map, their bar and their cards.
 */
export interface MapTraces {
  /** One per trace, in order of appearance (which numbers the colours). */
  items: MapRouteItem[]
  /** The item each child rides; a child without a route has none. */
  itemIdByChildId: ReadonlyMap<string, string>
  /** The index of each child's trace among the map's (`multiTrack`), by child id. */
  indexByChildId: ReadonlyMap<string, number>
}

/** Completes items and their children with each child's index (`routeIndexById`). */
export function mapTraces(
  items: MapRouteItem[],
  itemIdByChildId: ReadonlyMap<string, string>
): MapTraces {
  const indexByItemId = routeIndexById(items)
  const indexByChildId = new Map<string, number>()
  for (const [childId, itemId] of itemIdByChildId) {
    const index = indexByItemId.get(itemId)
    if (index !== undefined) indexByChildId.set(childId, index)
  }
  return { items, itemIdByChildId, indexByChildId }
}

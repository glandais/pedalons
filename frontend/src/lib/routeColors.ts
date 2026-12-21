import type { multiTrackStroke } from './mapPalette'

/** The stroke of a trace on a map with several (`multiTrackStroke`): a colour, dashed one loop out of two. */
export type TrackStroke = ReturnType<typeof multiTrackStroke>

/**
 * The index of each map item's trace among the items that **have** a route, by item id; an item with
 * no route has none. The colour is resolved last, with the palette of the basemap on screen
 * (`multiTrackStroke(useMapPalette(), index)`, ledger BRAND-12).
 *
 * The ride page's map and its group cards both go through it (via `rideMapRoutes`, one item per
 * distinct route), so the bar in front of a group's name is the colour of its trace, shared by every
 * group on that route — computing it from `sortOrder` would drift as soon as the ride has a main
 * route or two groups share one.
 */
export function routeIndexById(items: { id: string; routeSlug?: string }[]): Map<string, number> {
  const indexes = new Map<string, number>()
  items.filter((item) => item.routeSlug).forEach((item, i) => indexes.set(item.id, i))
  return indexes
}
